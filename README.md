# E-JUST Indoor Navigation - Building 10 pilot

## Prototype Demo

[![E-JUST Indoor Navigation Prototype Demo](https://drive.google.com/thumbnail?id=1tHhKLfajJGa_GBHdkjRpyhJpA9tVNHH8&sz=w1000)](https://drive.google.com/file/d/1tHhKLfajJGa_GBHdkjRpyhJpA9tVNHH8/view)

> Click the thumbnail above to watch the full **EJUST_NAV_DEMO.mp4** prototype video on Google Drive.

## Run (no build step)
1. Save the 3 plan images as assets/plans/b10-g.png, b10-f1.png, b10-f2.png
2. Serve the folder (service workers need http, not file://):
   py -m http.server 8000     →  http://localhost:8000
   (or: npx serve .  /  run.bat  /  ./run.sh)
3. Open index.html · Editor: editor.html · QR sheets: qr.html · Tests: tests.html

## Test
- Browser: open tests.html → all ✅
- Node: node tests/node.test.mjs → ALL PASS (Node 18+)
- Manual: Entrance → B10-2-09 in Shortest, then Accessible only (must use elevator)

## Add a new building (data only, no code changes)
1. Copy data/building10.json → data/buildingNN.json, edit building/floors/nodes/edges/rooms.
2. Add one line to data/buildings.json: {"id":"NN","name_en":"…","name_ar":"…","file":"data/buildingNN.json"}
3. Put its plan images under assets/plans/ and reference them in floors[].image.

## Edit nodes / rooms
Open editor.html → pick floor → Select/drag to move, Add node, Connect (click 2 nodes),
Polygon (click points → Finish), Calibrate (click 2 known points, enter real metres),
Validate, then Export JSON and replace data/building10.json. Work autosaves to localStorage.

## Notes
- Coordinates are pixels on a normalised 1000×1000 plan. floors[].metersPerPixel is editable.
- Room door/center nodes and their edges are expanded from rooms[] at load (js/data.js);
  the editor exports the fully expanded graph. Stairs edges are accessible:false,
  elevator edges accessible:true — Accessible mode therefore can never route via stairs.
- Character playback is accelerated for watchability; the ETA shown uses a real 1.3 m/s walk.
- No tracking: nothing leaves the device. Future positioning plugs into js/position.js.
