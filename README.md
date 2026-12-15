# Rally social

App web (telefono e PC) che legge le classifiche in diretta da FICR (apirally.ficr.it) e crea storie (1080×1920) e post (1080×1350) per Instagram sui template Canva "Classifiche storia".

- Apre da sola il rally più recente su FICR (anche se in corso); si può sceglierne un altro dal menu.
- Classifiche: shakedown, ogni PS (della prova o generale dopo la prova), finale. Filtro per classe e numero di righe.
- Template: uno per sponsor (Eliotec, MEG, Asti Global), con anteprima dal vivo. La PS sceglie lo sponsor come nel Canva (PS1/4 Eliotec, PS2/5 MEG, PS3/6 Asti), ma si può cambiare.
- "Condividi" sul telefono apre il menu di condivisione (Instagram compreso); "Scarica PNG" salva il file.

## Aggiungere o cambiare un template

1. In Canva fai una copia della pagina e togli titolo e righe della classifica (lascia sfondo, foto e loghi).
2. Esporta in JPG 1080×1920 e salva in `templates/story-<id>.jpg`. Il post (`templates/post-<id>.jpg`, 1080×1350) è la parte alta della storia (0–500 px) unita alla parte bassa (1070–1920 px).
3. Aggiungi lo sponsor in `templates/templates.json`.
