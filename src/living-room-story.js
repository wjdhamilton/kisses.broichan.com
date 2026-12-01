// The living-room chapter uses this authored copy independently of the editor plan.
// The major task's explicit rug-and-furniture criteria own completion; the
// tentative South-wing/cat note is not an additional objective or puzzle.
const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};

export const LIVING_ROOM_STORY_CRITERIA = 'The rug clutter is put away and the furniture is restored.';

export const LIVING_ROOM_STORY_CONTENT = freeze({
  "tasks": [
    {
      "id": "living-room",
      "label": "Tidy the living room",
      "objective": "Put the living room in order: clear the rug, restore the furniture, and tidy everything up",
      "hints": [
        "Get Master off his phone",
        "Perhaps you should show him your glory?",
        "Flash your tache at Master (press B)!"
      ],
      "intro": [
        {
          "id": "living-room-intro",
          "title": "Ask Master for help",
          "speaker": "",
          "text": "He doesn't understand you! Use your mighty bumtache (Press B / △)!",
          "artwork": "furniture"
        }
      ],
      "completion": [
        {
          "id": "living-room-complete",
          "title": "Living room complete",
          "speaker": "",
          "text": "[Placeholder: the living room is ready. Introduce the next major task.]",
          "artwork": "house"
        }
      ]
    },
    {
      "id": "ask-master",
      "label": "Ask Master for help",
      "objective": "Try the bum-tache to catch Master’s attention.",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [],
      "completion": [
        {
          "id": "ask-master-rug-refusal",
          "title": "Tidy the rug",
          "speaker": "",
          "text": "Master needs the rug clear before he can fix the furniture. Pick up the clutter and carry it to the highlighted storage spots.",
          "artwork": "rug"
        }
      ]
    },
    {
      "id": "rug",
      "label": "Clear the rug",
      "objective": "Move the clutter off the rug so Master can start.",
      "hints": [
        "Pick up the loose things on the rug. Put them away while Master works.",
        "Walk over an object to carry it. Its matching storage circle lights up.",
        "Carry books to BOOKS, shoes to SHOES and cups to MUGS. Touch the correct circle with the item."
      ],
      "intro": [],
      "completion": []
    },
    {
      "id": "recruit-master",
      "label": "Get Master off his phone",
      "objective": "Use the bum-tache again so Master begins the furniture.",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [],
      "completion": []
    },
    {
      "id": "kitty-interference",
      "label": "Help tidy the living room",
      "objective": "Put the clutter away while Master restores the furniture.",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [],
      "completion": []
    }
  ]
});

const [chapter, ...subtasks] = LIVING_ROOM_STORY_CONTENT.tasks;
export const LIVING_ROOM_CHECKPOINT_CONTENT = freeze({
  tasks: [{ ...chapter, intro: [{ ...chapter.intro[0], title: chapter.label,
    text: 'The room needs tidied, but only Master can move the furniture. Get him moving, and clear up the clutter!' }] },
  ...subtasks],
});

// Provisional supplemental copy belongs here, separate from the authored words.
export const LIVING_ROOM_STORY_FALLBACKS = freeze({
  working: [
    'Master is restoring the furniture. Put away any loose things while he works.',
    'Carry loose things to their matching storage circles. Books go to BOOKS, shoes to SHOES and cups to MUGS.',
    'Walk over a loose object to pick it up, then touch its matching storage circle with it.',
  ],
  furnitureDone: [
    'The furniture is restored. Put the remaining original rug clutter into storage.',
    'Carry each remaining rug item to its matching storage circle. Dropping it elsewhere leaves the job unfinished.',
    'Books go to BOOKS, shoes to SHOES and cups to MUGS. Touch the correct circle with the carried item.',
  ],
  carrying: 'Take the item in Broichan’s mouth to its highlighted matching storage circle.',
});

export function livingRoomStoryGuidance(progress, taskId, {
  remainingFurniture = Infinity, remainingItems = 0, carryingItem = null,
} = {}) {
  const task = LIVING_ROOM_STORY_CONTENT.tasks.find(entry => entry.id === taskId);
  if (!task) return null;
  const major = LIVING_ROOM_STORY_CONTENT.tasks[0];
  let hints = task.hints.some(hint => hint.trim()) ? task.hints : major.hints;
  if (taskId === 'kitty-interference') {
    hints = remainingFurniture === 0 && remainingItems > 0 ? LIVING_ROOM_STORY_FALLBACKS.furnitureDone
      : LIVING_ROOM_STORY_FALLBACKS.working;
  }
  const hintLevel = Math.max(0, Math.min(hints.length - 1, progress?.hintLevels?.[taskId] ?? 0));
  const hint = carryingItem && ['rug', 'kitty-interference'].includes(taskId)
    ? LIVING_ROOM_STORY_FALLBACKS.carrying : hints[hintLevel];
  return { title: task.objective, hint, hintLevel, taskId };
}
