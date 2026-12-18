# CCHS Kengeri Campus

3D website for the Centre for Counselling and Health Services (CCHS), CHRIST (Deemed to be University), Bangalore Kengeri Campus.

It has two tabs:

- **Centre for Counselling**: choose a programme and the camera flies to that counsellor's room. Also covers services, the Happiness Hub, Peer Education and the Kengeri Vibes calendar.
- **Health Services**: opening hours, emergency contacts, services and medical camps.

The campus model is a schematic, not a map.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page content, styling, counsellor list, hours and calendar |
| `scene.js` | The 3D campus and the breathing dove, built with three.js |
| `img/` | Logos and photographs |

## Updating

- Counsellors are in the `T` list near the end of `index.html`. If a room changes, also change `ROOMS` in `scene.js`.
- Health Centre hours are in the `H` list, in minutes after midnight.
- Awareness days are in the `V` list.

No build step is needed. To preview it, run `python3 -m http.server` in this folder and open `http://localhost:8000`.
