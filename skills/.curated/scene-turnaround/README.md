# Scene Turnaround

Create a spatially consistent environment reference set from a short scene description.

The skill uses two linked stages:

1. A top-down orthographic geometry plate locks the floor plan, fixed objects, and four camera positions.
2. A 2x2 perspective grid uses the accepted geometry plate as an image reference.

The final grid contains:

1. Front-left corner looking toward back-right
2. Front-right corner looking toward back-left
3. Back-left corner looking toward front-right
4. Back-right corner looking toward front-left

Before final generation, the skill defines the visible walls, hidden walls, visible objects, occlusions, depth order, and screen positions for each panel. This prevents four similar camera views from passing as a turnaround.

## Use

Describe the scene and its fixed objects. For example:

```text
Create a scene turnaround of a small 1980s motel room at night. Put the bed against the back wall, a green lamp on the right bedside table, a rain-covered window on the right wall, and the entrance door on the front wall. Use moody cinematic realism.
```

The skill returns the geometry plate and the final 2x2 grid. These references can improve spatial guidance. The downstream video model still controls final continuity.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/scene-turnaround
```

Restart Codex after installation.
