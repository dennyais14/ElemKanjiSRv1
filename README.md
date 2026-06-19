# Kanji SRS Flashcard v2

App web offline generata dal PDF `kanji perapp.pdf`.

## Novità v2

- Corretto il problema della flashcard che in alcuni browser/Safari poteva apparire specchiata o illeggibile dopo il click.
- Nel pannello laterale i significati delle prossime schede sono nascosti, così il ripasso non viene facilitato.
- Aggiornato il service worker alla cache v2 per forzare il refresh dei file su GitHub Pages.

## Come usarla

1. Apri `index.html` con Safari/Chrome/Edge.
2. Scegli un gruppo dalla schermata iniziale.
3. Clicca la flashcard per girarla: davanti vedi il kanji, dietro i significati raggruppati e la pagina del libro.
4. Valuta il ricordo: `Non lo ricordo`, `Difficile`, `Bene`, `Facile`.

I progressi sono salvati nel browser con `localStorage`. Dalla sezione **Progressi** puoi copiare/importare il backup in JSON.

## Contenuto

- Gruppi: 30
- Kanji: 1026
- File principali: `index.html`, `styles.css`, `app.js`, `data.js`

## Nota

Questa v2 usa il PDF compatto con gruppi, indice dei significati e pagine. Una versione successiva può aggiungere etimologia, componenti e spiegazioni mnemoniche se viene fornito il PDF completo.
