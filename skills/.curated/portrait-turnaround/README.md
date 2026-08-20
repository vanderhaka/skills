# Portrait Turnaround

Create one consistent 3x3 head-and-shoulders reference grid from a short description of a person's look. The grid gives an image-to-video model multiple identity angles and expressions to reference.

The default grid contains:

1. Front neutral
2. Right three-quarter neutral
3. Right profile neutral
4. Left three-quarter neutral
5. Left profile neutral
6. Rear neutral
7. Front warm smile
8. Front serious or focused
9. Front surprised or alert

You can replace the three default expressions with scenario-specific expressions. The skill keeps identity, hairstyle, clothing, lighting, scale, crop, and background consistent across all panels.

Ask for a compact 2x2 turnaround when you only need front, profile, three-quarter, and rear views.

## Use

Describe the person, style, and expressions. For example:

```text
Create a portrait turnaround of a woman in her early 30s with a blunt black bob, green eyes, light freckles, a navy turtleneck, and cinematic realism. Use joyful, worried, and determined expressions.
```

A reference grid can improve visual guidance. The downstream video model still controls final identity consistency.

## Install

```bash
$skill-installer install https://github.com/vanderhaka/skills/tree/main/skills/.curated/portrait-turnaround
```

Restart Codex after installation.
