# เปิดโต๊ะ — เว็บสร้างและเล่น D&D ที่มี DM (approved 2026-12-27)

**Why:** DM and friends want to get a custom session running fast, in one web page, without juggling five sites. Voice stays on Discord.

**They decided:** a human DM is always present and can improvise; it is a website; NPCs answer from a written script; areas/traps trigger effects by themselves; few external assets, own images allowed; AI help for maps/campaigns.

**Goals (v1):** build a map with built-in tiles or own image; place NPCs/enemies; when->if->do zones; host a room by link; 3-5 players move, talk, roll, fight; fog; initiative; everything editable live; one sample one-shot playable to the end.
**Non-goals (v1):** voice/video, full 5e automation (spells, death saves), accounts, DM-less play, MCP server (v2; v1 has one-file campaigns plus a copy-prompt/paste-result AI path).
**Anti-goals:** hidden traps leaking to players' browsers; the machine overruling the DM; needing another program to build a campaign.

**Approaches:** (a) own web page with built-in editor, browser-to-browser [picked]; (b) RPG Maker MZ plus plugin like the friend's game: every campaign author needs RPG Maker; (c) Foundry VTT plus modules: fastest to play, paid, not their own.

**How (my calls):** plain JS, one self-contained index.html, static hosting. PeerJS for connections. DM's browser owns the state; players get a filtered view. Pure rules engine, tested in Node. IndexedDB autosave.
**Limits:** DM tab must stay open; some networks block direct connections.
