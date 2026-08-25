from __future__ import annotations
import importlib.util, json, subprocess, tempfile, unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "audit_repo.py"
SPEC = importlib.util.spec_from_file_location("audit_repo", SCRIPT); assert SPEC and SPEC.loader
AUDIT = importlib.util.module_from_spec(SPEC); SPEC.loader.exec_module(AUDIT)

def git(repo: Path, *args: str) -> str:
    result = subprocess.run(["git", "-C", str(repo), *args], text=True, capture_output=True)
    if result.returncode: raise AssertionError(result.stderr)
    return result.stdout.strip()

class CollectorTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.repo = Path(self.tmp.name) / "repo"; self.repo.mkdir()
        git(self.repo, "init", "-b", "main"); git(self.repo, "config", "user.name", "Test"); git(self.repo, "config", "user.email", "test@example.invalid")
        self.write("package.json", json.dumps({"scripts": {}, "dependencies": {}, "devDependencies": {}}))
        self.write(".env.example", "SAFE_KEY=\n"); self.write("src/base.ts", "export const ok = true;\n")
        git(self.repo, "add", "."); git(self.repo, "commit", "-m", "base"); self.base = git(self.repo, "rev-parse", "HEAD")
    def tearDown(self): self.tmp.cleanup()
    def write(self, path: str, content: str):
        target = self.repo / path; target.parent.mkdir(parents=True, exist_ok=True); target.write_text(content)
    def commit(self): git(self.repo, "add", "."); git(self.repo, "commit", "-m", "change"); return git(self.repo, "rev-parse", "HEAD")
    def collect(self, head): return AUDIT.collect(self.repo, mode="verify", base=self.base, head=head)

    def test_cross_layer_signals(self):
        package = json.loads((self.repo / "package.json").read_text()); package["devDependencies"] = {"runtime-mistake": "1"}; package["scripts"] = {"proof": "node scripts/proof.ts"}
        self.write("package.json", json.dumps(package)); self.write("scripts/proof.ts", "console.log('proof')\n")
        self.write("src/lib/send.ts", "import x from 'runtime-mistake'; export const f=()=>{if(process.env.REPORTING_EMAIL_ENABLED)return client.emails.send(x)}\n")
        evidence = self.collect(self.commit())
        self.assertEqual("runtime-mistake", evidence["runtimeImportsFromDevDependencies"][0]["package"])
        self.assertIn("REPORTING_EMAIL_ENABLED", evidence["sideEffectCandidates"][0]["observedGateTokens"])
        self.assertIn("REPORTING_EMAIL_ENABLED", {row["key"] for row in evidence["environment"]["missingFromExamples"]})
        self.assertTrue(evidence["executableHarness"][0]["advertisedButOutsideTypecheck"])

    def test_weak_oracle_and_secret_skip(self):
        self.write("src/x.test.ts", "const sql=readFileSync('x'); expect(sql).toContain('grant'); const y=getCachedFormulaValue(c)\n")
        self.write(".env.local", "PRIVATE_TOKEN=do-not-print\n"); git(self.repo, "add", "-f", ".env.local"); git(self.repo, "add", "."); git(self.repo, "commit", "-m", "change")
        evidence = self.collect(git(self.repo, "rev-parse", "HEAD")); rendered = json.dumps(evidence)
        self.assertEqual({"source-string-assertion", "cached-generated-value"}, set(evidence["testOracleIndicators"][0]["indicators"]))
        self.assertIn(".env.local", evidence["sensitiveFilesSkipped"]); self.assertNotIn("do-not-print", rendered)

if __name__ == "__main__": unittest.main()
