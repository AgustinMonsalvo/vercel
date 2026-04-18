(function(){
// 10 niveles con dificultad progresiva.
// Bloques: avanzar, izquierda, derecha, repetir.

const LEVELS = [
  {
    n: 1, title: "Primer paso",
    brief: "Solo sabes avanzar. Llega a la meta.",
    cols: 5, rows: 3,
    start: [0, 1], dir: 1, goal: [3, 1],
    walls: [], traps: [],
    allowed: ["avanzar"],
    budget: null,
    hint: "Tres casillas hacia adelante."
  },
  {
    n: 2, title: "Giro a la derecha",
    brief: "Nuevo bloque: girar a la derecha.",
    cols: 5, rows: 4,
    start: [0, 0], dir: 1, goal: [3, 3],
    walls: [], traps: [],
    allowed: ["avanzar","derecha"],
    budget: null,
    hint: "Avanza, gira, avanza."
  },
  {
    n: 3, title: "Giro a la izquierda",
    brief: "Ahora también puedes girar a la izquierda.",
    cols: 6, rows: 4,
    start: [0, 3], dir: 0, goal: [4, 0],
    walls: [[2,2],[2,3]], traps: [],
    allowed: ["avanzar","izquierda","derecha"],
    budget: null,
  },
  {
    n: 4, title: "Doble esquina",
    brief: "Dos giros. Planifica el orden.",
    cols: 6, rows: 5,
    start: [0, 4], dir: 0, goal: [5, 2],
    walls: [[1,2],[2,2],[3,2],[3,3],[3,4]],
    traps: [],
    allowed: ["avanzar","izquierda","derecha"],
    budget: null,
  },
  {
    n: 5, title: "Minas dispersas",
    brief: "Las casillas rojas te eliminan.",
    cols: 7, rows: 5,
    start: [0, 2], dir: 1, goal: [6, 2],
    walls: [],
    traps: [[2,2],[4,2],[3,1],[3,3]],
    allowed: ["avanzar","izquierda","derecha"],
    budget: null,
    hint: "Busca un camino que bordee las trampas."
  },
  {
    n: 6, title: "Bucle: repetir",
    brief: "Nuevo bloque: repetir. Solo 3 bloques en total.",
    cols: 7, rows: 3,
    start: [0, 1], dir: 1, goal: [6, 1],
    walls: [], traps: [],
    allowed: ["avanzar","repetir"],
    budget: 3,
    hint: "Un bucle que repite 6 veces 'avanzar'."
  },
  {
    n: 7, title: "Escalera",
    brief: "El patrón sube y sube. Usa 'repetir'.",
    cols: 7, rows: 7,
    start: [0, 6], dir: 0, goal: [6, 0],
    walls: [], traps: [],
    allowed: ["avanzar","izquierda","derecha","repetir"],
    budget: 5,
    hint: "Avanza → der → avanza → izq, repetido 3 veces."
  },
  {
    n: 8, title: "Serpentina",
    brief: "Un pasillo en zig-zag. Usa un bucle.",
    cols: 7, rows: 5,
    start: [0, 4], dir: 0, goal: [6, 0],
    walls: [
      [1,3],[2,3],[3,3],[4,3],[5,3],
      [1,1],[2,1],[3,1],[4,1],[5,1],
    ],
    traps: [],
    allowed: ["avanzar","izquierda","derecha","repetir"],
    budget: 8,
    hint: "Sube, cruza a la derecha, sube, cruza a la izquierda, sube."
  },
  {
    n: 9, title: "Pasillo de agujas",
    brief: "Trampas arriba y abajo. No te desvíes.",
    cols: 8, rows: 5,
    start: [0, 2], dir: 1, goal: [7, 2],
    walls: [],
    traps: [
      [1,1],[3,1],[5,1],
      [2,3],[4,3],[6,3],
      [2,0],[4,0],[6,0],
      [1,4],[3,4],[5,4]
    ],
    allowed: ["avanzar","izquierda","derecha","repetir"],
    budget: 3,
    hint: "La fila central es segura. Un bucle 'repetir 7 veces avanzar' basta."
  },
  {
    n: 10, title: "Última prueba",
    brief: "Trampas, paredes, y solo 7 bloques.",
    cols: 8, rows: 6,
    start: [0, 5], dir: 0, goal: [7, 0],
    walls: [
      [1,4],[2,4],[3,4],
      [2,2],[3,2],[4,2],
      [5,4],[6,4],
      [5,1],[5,0],
    ],
    traps: [
      [4,5],[6,3],[7,5],[0,0],[2,0]
    ],
    allowed: ["avanzar","izquierda","derecha","repetir"],
    budget: 7,
    hint: "Combina bucles cortos con giros precisos."
  },
];

window.LEVELS = LEVELS;
})();
