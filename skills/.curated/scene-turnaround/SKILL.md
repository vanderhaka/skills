---
name: scene-turnaround
description: Generate a spatially consistent scene reference set from a described room, set, location, or environment. Use when the user wants a top-down scene plan, four corner views, a multi-angle environment reference, a spatially consistent scene sheet, or reference images for video generation.
---

# Scene Turnaround

## Purpose

Turn a short scene description into two linked reference images. First create an accepted top-down geometry plate. Then use that plate as an image reference for one 2x2 grid of four corner views.

## Workflow

1. Extract the scene from the user's request.
   - Treat every stated architectural feature, object, material, color, light source, weather condition, time of day, visual style, and camera detail as a lock.
   - When the user supplies a reference image, inspect it and use it as a layout or style reference.
   - Apply defaults only to details the user did not specify.
   - Proceed directly when the request contains a usable scene description.

2. Build one written scene bible.
   - Define the scene boundary and its proportions.
   - Use a fixed coordinate system: back is north and top, front is south and bottom, left is west, and right is east.
   - Assign every door, window, opening, architectural feature, large object, prop, person, and light source to one wall or fixed coordinate.
   - Record each anchor's count, orientation, spacing, size, material, and color.
   - Keep requested people at fixed coordinates and in fixed poses.
   - Use this scene bible as the single source of truth for both images.

3. Apply these defaults:
   - rectangular room or rectangular scene boundary
   - realistic dimensions and object scale
   - no people
   - camera height of 1.6 m
   - 28 mm full-frame-equivalent lens
   - level horizon with no camera roll
   - moderate depth of field
   - consistent exposure and white balance
   - photorealistic cinematic reference photography for the final grid

4. Generate the top-down geometry plate first.
   - Use a true orthographic top-down cutaway with the roof and ceiling removed.
   - Put the back wall at the top, front wall at the bottom, left wall on the left, and right wall on the right.
   - Show every fixed anchor at its scene-bible coordinate with its correct footprint and orientation.
   - Match the scene's main materials and colors so the plate is useful as an image reference.
   - Place four camera markers slightly inward from the corners.
   - Point every camera arrow toward the same scene center.
   - Camera A is front-left, camera B is front-right, camera C is back-left, and camera D is back-right.
   - Labels and camera arrows are allowed on the geometry plate.
   - Use one image for the geometry plate. Keep it separate from the final grid.

5. Gate the geometry plate before perspective generation.
   - The plate is a top-down orthographic view, not a perspective room image.
   - Every scene-bible anchor appears once at the correct coordinate.
   - Doors, windows, openings, furniture, and lights use the correct wall and orientation.
   - All four camera markers occupy different corners and point toward the center.
   - Correct a failed plate once. If the second plate still fails, return the best plate and state each failed criterion. Stop before final-grid generation.

6. Derive one detailed view contract for each final panel from the accepted plate.
   - For every anchor, state `visible`, `partially occluded`, or `hidden` for that camera.
   - For every visible anchor, state foreground, middle ground, or background.
   - For every visible anchor, state its expected screen region: left, center, or right.
   - Show only anchors that the floor plan and field of view permit.
   - Keep near-to-far ordering consistent with the plate.
   - Make close objects larger and allow correct perspective occlusion.

7. Use this fixed indoor camera and wall-visibility contract:
   - Top left, camera A: front-left corner looking toward back-right. Show the back and right walls. Keep the front and left walls behind the camera.
   - Top right, camera B: front-right corner looking toward back-left. Show the back and left walls. Keep the front and right walls behind the camera.
   - Bottom left, camera C: back-left corner looking toward front-right. Show the front and right walls. Keep the back and left walls behind the camera.
   - Bottom right, camera D: back-right corner looking toward front-left. Show the front and left walls. Keep the back and right walls behind the camera.
   - For an outdoor scene, use the same four boundary corners and derive visible anchors from the accepted plate.

8. Generate the final 2x2 grid with the accepted geometry plate attached as an image reference.
   - Use the tool's reference-image or recent-image mechanism.
   - Include the user's reference image as an additional reference when present and supported.
   - Generate the four panels together in one image.
   - Treat the scene as one fixed 3D environment viewed by four different cameras.
   - Use the detailed view contracts in the prompt.
   - Use one square composition with four equal panels and thin white gutters.
   - Use no text, numbers, labels, floor-plan graphics, duplicated views, mirrored rooms, or decorative borders in the final grid.

9. Add these final-grid consistency locks:
   - Keep floor plan, architecture, object count, coordinates, orientation, materials, colors, wear, weather, and light direction fixed.
   - Keep camera height, lens, horizon, exposure, aspect ratio, and visual style fixed.
   - Make the four camera positions clearly different.
   - Make perspective, screen position, scale, and occlusion change logically with each camera.
   - Keep doors, windows, and wall-mounted features on their assigned walls.

10. Inspect the final grid against every completion criterion:
    - The image is a clear 2x2 grid with four unique corner views.
    - Every panel follows its camera and wall-visibility contract.
    - Every visible anchor uses the expected screen region and depth order.
    - Every hidden anchor stays out of view.
    - The grid matches the accepted geometry plate.
    - Object counts, coordinates, materials, colors, and orientations stay consistent.
    - Camera height, lens character, horizon, exposure, and style stay consistent.
    - The grid has no mirrored room, duplicated view, label, or unexplained added or missing object.

11. Correct a failed final grid.
    - Attach the accepted geometry plate and the failed grid as references when supported.
    - Name each failed panel, camera position, visible wall, hidden wall, and changed spatial anchor.
    - Restate the affected panel's screen-position and depth-order contract.
    - Preserve successful panels when the tool supports image editing.
    - Make at most two correction attempts after the first final-grid generation.
    - After three total final-grid attempts, return the best result and state each remaining failed criterion.

12. Return both accepted images.
    - Return the top-down geometry plate first.
    - Return the final 2x2 grid second.
    - Provide the written scene bible, view contracts, or expanded prompts only when the user asks for them.

## Completion

The skill is complete when the geometry plate passes its gate and the final grid passes every completion criterion. It also completes when a bounded failure path returns the best available image and identifies each remaining failed criterion.
