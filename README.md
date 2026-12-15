# Rally social

App web (telefono e PC) che legge le classifiche in diretta da FICR (apirally.ficr.it) e crea storie (1080×1920) e post (1080×1350) per Instagram sui template Canva "Classifiche storia".

- Apre da sola il rally più recente su FICR (anche se in corso); si può sceglierne un altro dal menu.
- Classifiche: shakedown, ogni PS (della prova o generale dopo la prova), finale. Filtro per classe e numero di righe.
- Sponsor: un solo sfondo (`templates/story-base.jpg`, `post-base.jpg`) e il logo sponsor disegnato in basso a sinistra. I loghi arrivano dalla cartella Canva "Loghi Sponsor" e si scelgono con la ricerca. Ogni PS propone lo striscione previsto (PS1/4 Eliotec, PS2/5 MEG, PS3/6 Asti); "Automatico" torna a quello.
- "Condividi" sul telefono apre il menu di condivisione (Instagram compreso); "Scarica PNG" salva il file.

## Aggiungere sponsor

1. Metti il logo nella cartella Canva "Loghi Sponsor", con il nome dello sponsor.
2. Il logo va esportato in PNG (fondo trasparente) e salvato in `templates/sponsors/<id>.png` (lato max 480 px).
3. Aggiungilo in `templates/sponsors.json` (`id`, `name`, `file`; `psDefault` per le PS in cui proporlo; `banner: true` per gli striscioni già larghi, che non hanno il riquadro bianco).

La posizione del logo è `sponsorSlot` in `templates/templates.json`.
