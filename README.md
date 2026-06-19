# Kanji SRS Flashcard v1

App web offline generata dal PDF `kanji perapp.pdf`.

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

Questa v1 usa il PDF compatto con gruppi, indice dei significati e pagine. Una v2 può aggiungere etimologia, componenti e spiegazioni mnemoniche se viene fornito il PDF completo.
