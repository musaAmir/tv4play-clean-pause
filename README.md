# TV4 Play — Ren Pausbild

Ett litet Chrome-tillägg som tar bort pausreklam och den svarta pausbakgrunden (`.avod-web-player-pause`) på TV4 Play så att du alltid ser den pausade stillbilden direkt.

## Hur det fungerar

1. **CSS utan blink (`content.css`)**: Döljer `.avod-web-player-pause`, `.visit-advertiser-link` och "Annons / Stäng annons"-raden direkt vid sidladdning.
2. **Ren avstängning av pausläget (`content.js`)**: Bevakar `.avod-web-player-pause` med `MutationObserver` och triggar TV4 Plays egen `#close-pause-ad-button` (`pointerdown`) så att spelarens interna `isPauseAd`-läge återställs och vanliga kontroller fungerar som de ska.
3. **Snabbknapp `H`**: Tryck `H` i spelaren för att direkt dölja/visa spelarens kontroller och gradient när du vill detaljgranska bilden. Det finns även ett val i popupen för att dölja kontroller automatiskt vid paus.

## Installation i Chrome

1. Öppna `chrome://extensions`
2. Slå på **Utvecklarläge** (uppe till höger)
3. Klicka **Läs in opaketerat tillägg** och välj mappen `/Users/amirmusa/Projects/Extensions/tv4play-clean-pause`
4. Ladda om din TV4 Play-flik
