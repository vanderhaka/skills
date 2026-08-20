---
name: portrait-turnaround
description: Generate a consistent 3x3 head-and-shoulders video reference sheet from a described look. Use when the user describes a person, character, model, avatar, or head design and wants a reusable identity grid, multi-angle head views, an expression sheet, or an image reference for a video model. Also produce a compact 2x2 turnaround when the user explicitly requests it.
---

# Portrait Turnaround

## Purpose

Turn a short appearance description into one square reference image of the same person. The default 3x3 layout combines six neutral head angles with three front-facing expressions for downstream video generation.

## Workflow

1. Extract the look from the user's request.
   - Treat each stated physical trait, hairstyle, clothing detail, visual style, background choice, and expression as a lock.
   - When the user supplies a reference image, inspect it and use it as the identity and appearance reference.
   - Apply the defaults below only to details the user did not specify.
   - Proceed directly when the request contains a usable look description.

2. Select the layout.
   - Use the 3x3 video layout by default.
   - Use the 3x3 video layout when the user mentions video, animation, identity consistency, expressions, scenarios, or a character reference sheet.
   - Use the compact 2x2 layout only when the user explicitly requests 2x2, four views, or a compact turnaround.

3. Apply these defaults:
   - adult person
   - natural appearance
   - short, tidy dark-brown hair
   - calm, neutral expression for angle cells
   - plain charcoal crew-neck shirt
   - photorealistic studio reference photography
   - soft, even lighting
   - light neutral-gray background
   - head and upper shoulders centered in each panel

4. Build the fixed 3x3 video layout:
   - Top left: exact face-on front view with a neutral expression.
   - Top center: right-facing three-quarter view at about 45 degrees with a neutral expression.
   - Top right: exact right-facing side profile at 90 degrees with a neutral expression.
   - Middle left: left-facing three-quarter view at about 45 degrees with a neutral expression.
   - Middle center: exact left-facing side profile at 90 degrees with a neutral expression.
   - Middle right: exact rear view from behind.
   - Bottom left: exact face-on front view with a warm smile.
   - Bottom center: exact face-on front view with a serious or focused expression.
   - Bottom right: exact face-on front view with a surprised or alert expression and a slightly open mouth.
   - Replace the three bottom-row expressions with user-specified expressions when present.
   - When the user supplies more than three expressions, choose the three with the most distinct eye, brow, and mouth shapes. State which three were used.

5. Build the compact 2x2 layout when selected:
   - Top left: exact face-on front view.
   - Top right: exact right-facing side profile at 90 degrees.
   - Bottom left: right-facing three-quarter view at about 45 degrees.
   - Bottom right: exact rear view from behind.

6. Add these consistency locks to the prompt:
   - Show the same person in every panel.
   - Keep identity, facial structure, skin details, hairstyle, clothing, camera height, scale, crop, lighting, and background consistent.
   - In expression cells, change only the facial expression. Keep the head face-on and keep all other details fixed.
   - Use one square composition with equal panels and thin white gutters.
   - Keep the head and upper shoulders fully visible in each panel.
   - Use no text, numbers, labels, extra people, overlapping panels, props, or decorative elements.

7. Generate the square image with the available image-generation tool.
   - For a new described look, generate a new image.
   - For an attached reference image, pass that image to the edit or reference-image path supported by the tool.

8. Inspect the result against every completion criterion:
   - The image uses the selected grid size and correct cell positions.
   - Every panel shows one consistent identity.
   - Every angle matches its specified direction and rotation.
   - The 3x3 bottom row contains three distinct front-facing expressions.
   - Expression changes preserve facial structure and all non-expression details.
   - Crop, scale, clothing, lighting, and background are consistent.
   - The image has no labels, extra people, duplicate angle cells, or obstructed heads.

9. Correct a failed result.
   - List the failed cells or consistency locks in the correction prompt.
   - Preserve successful cells and the person's identity when the tool supports image editing.
   - Make at most two correction attempts after the first generation.
   - After three total attempts, return the best result and state each remaining failed criterion.

10. Return the final image with one short sentence.
    - Provide the expanded prompt only when the user asks for it.

## Completion

The skill is complete when the returned image passes every completion criterion, or when three total attempts are complete and the response identifies each remaining failed criterion.
