// Approved Task 1 copy from kisses-story-plan (4).json. This is a static
// implementation brief: the independently saved editor plan never drives play.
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
          "title": "Tidy the living room",
          "speaker": "",
          "text": "The room needs tidied, but only Master can move the furniture. Get him moving, and clear up the clutter!",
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
      "completion": []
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
      "label": "Keep the furniture work moving",
      "objective": "Help to tidy up and stop Master getting distracted",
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

// Provisional supplemental copy belongs here, separate from the authored words.
// Shared phone/ponder recovery is the first implementation's attention trick.
export const LIVING_ROOM_STORY_FALLBACKS = freeze({
  working: [
    'Master is restoring the furniture. Put other loose things away while he works, dodge the girls looking for cuddles, and keep an eye on him.',
    'Carry loose things to their matching storage circles. A cuddle lasts three seconds; all girls leave you alone during the release cooldown. Remind Master if he finds his phone.',
    'Walk over a loose object, then touch its matching storage circle with it. Face Master and press B if he stops working.',
  ],
  phone: [
    'Master has stopped to use his phone. He needs another reminder.',
    'Show Master your glory again where he can see it.',
    'Face Master in clear view and press B. Stay still until the bum-tache reveal finishes.',
  ],
  pondering: [
    'Master has stopped to ponder. Catch his attention so he carries on.',
    'Show Master your glory again where he can see it.',
    'Face Master in clear view and press B. Let the bum-tache reveal finish.',
  ],
  furnitureDone: [
    'The furniture is restored. Put the remaining original rug clutter into storage.',
    'Carry each remaining rug item to its matching storage circle. Dropping it elsewhere leaves the job unfinished.',
    'Books go to BOOKS, shoes to SHOES and cups to MUGS. Touch the correct circle with the carried item.',
  ],
  carrying: 'Take the item in Broichan’s mouth to its highlighted matching storage circle.',
});

export function livingRoomStoryGuidance(progress, taskId, {
  james = null, remainingFurniture = Infinity, remainingItems = 0, carryingItem = null,
} = {}) {
  const task = LIVING_ROOM_STORY_CONTENT.tasks.find(entry => entry.id === taskId);
  if (!task) return null;
  const major = LIVING_ROOM_STORY_CONTENT.tasks[0];
  let hints = task.hints.some(hint => hint.trim()) ? task.hints : major.hints;
  if (taskId === 'kitty-interference') {
    hints = remainingFurniture === 0 && remainingItems > 0 ? LIVING_ROOM_STORY_FALLBACKS.furnitureDone
      : james?.mode === 'distracted' ? LIVING_ROOM_STORY_FALLBACKS.phone
        : james?.mode === 'pondering' ? LIVING_ROOM_STORY_FALLBACKS.pondering
          : LIVING_ROOM_STORY_FALLBACKS.working;
  }
  const hintLevel = Math.max(0, Math.min(hints.length - 1, progress?.hintLevels?.[taskId] ?? 0));
  const hint = carryingItem && ['rug', 'kitty-interference'].includes(taskId)
    && (taskId === 'rug' || !['distracted', 'pondering'].includes(james?.mode))
    ? LIVING_ROOM_STORY_FALLBACKS.carrying : hints[hintLevel];
  return { title: task.objective, hint, hintLevel, taskId };
}
