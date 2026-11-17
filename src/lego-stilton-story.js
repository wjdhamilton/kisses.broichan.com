// Snapshot of the authored Lego brief read from story/plan.json on 17 November 2026.
// Runtime copy corrects controls; the independent saved authoring plan is untouched.
// Gameplay events own the gates. Panel playback never advances the chapter.
export const LEGO_STILTON_STORY_CONTENT = {
  "tasks": [
    {
      "id": "lego",
      "label": "Clear the Lego",
      "objective": "Send the girls away, then sweep every Lego block into its tub.",
      "hints": [
        "The girls are in the way. Broichan can persuade them to play elsewhere.",
        "A nasty smell clears the play circle. His tail can sweep the blocks into the tub.",
        "Try T + WASD at the Lego first. After the girls push Broichan away, sniff the kitchen hamper with C. Eat the Stilton, return for the automatic fart, then sweep. F unlocks afterwards."
      ],
      "intro": [
        {
          "id": "lego-intro",
          "title": "Clear the Lego",
          "speaker": "",
          "text": "Oh no!! The girls have tipped all their lego out in the Reading Room. Go and put it away!",
          "artwork": "lego"
        }
      ],
      "completion": [
        {
          "id": "lego-complete",
          "title": "Clear the Lego · complete",
          "speaker": "",
          "text": "[Placeholder: the Lego is packed away. Grandma and Pa arrive at the east lobby.]",
          "artwork": "lego"
        }
      ]
    },
    {
      "id": "lego-try",
      "label": "Try and remove the Lego",
      "objective": "He should try and tidy up the Lego, but he cannot since the girls won't let him",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [
        {
          "id": "intro-2",
          "title": "Oh no! There's Lego everywhere!",
          "speaker": "",
          "text": "The girls have tipped all the Lego out in the Reading Room, that'll never do! Go through and tidy it up. ",
          "artwork": "house"
        },
        {
          "id": "intro-3",
          "title": "Tail Sweep",
          "speaker": "",
          "text": "Hold T + WASD to sweep tail-first",
          "artwork": "house"
        }
      ],
      "completion": []
    },
    {
      "id": "lego-find",
      "label": "Find something disgusting to eat",
      "objective": "Broichan should go through to the kitchen and find Grandpa's Christmas hamper",
      "hints": [
        "Perhaps your digestive tract could provide a solution?",
        "Go and look in the kitchen for something not-so-delicious",
        "Go to the kitchen and eat the fancy hand-ladled stilton"
      ],
      "intro": [
        {
          "id": "intro-3",
          "title": "Need to move the girls",
          "speaker": "",
          "text": "Well, that was rude! You'll need to find another way to move the girls. Go to the kitchen and sniff out Grandpa’s Christmas hamper with C.",
          "artwork": "house"
        },
        {
          "id": "intro-4",
          "title": "Find the stinky cheese",
          "speaker": "",
          "text": "Didn't Mistress say there is something disgusting in the hamper? Press C to sniff it out!",
          "artwork": "house"
        }
      ],
      "completion": [
        {
          "id": "completion-5",
          "title": "Hamper found!",
          "speaker": "",
          "text": "There's something dreadful in there. Is it moving about?",
          "artwork": "house"
        }
      ]
    },
    {
      "id": "lego-eat",
      "label": "Catch the hand-ladled Stinky Stilton",
      "objective": "Eat the Stinky Stilton without being sick.",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [
        {
          "id": "intro-8",
          "title": "Stinky Stilton",
          "speaker": "",
          "text": "That's the stuff! Oh, it smells awful. Can you keep it down long enough to generate an apocalyptic trump? Run up to the hamper to find out. ",
          "artwork": "house"
        }
      ],
      "completion": []
    },
    {
      "id": "lego-move",
      "label": "Move the girls",
      "objective": "Go back to the girls before you achieve critical mass and fart. They will run away and leave you with the lego",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [
        {
          "id": "intro-7",
          "title": "Let it go",
          "speaker": "",
          "text": "Oh, heavens that's bad! Get to the Reading Room before your cork pops!",
          "artwork": "house"
        }
      ],
      "completion": [
        {
          "id": "completion-9",
          "title": "That worked",
          "speaker": "",
          "text": "What's more, you might have a few left in you. Press F to fart at will!",
          "artwork": "house"
        }
      ]
    },
    {
      "id": "lego-sweep",
      "label": "Sweep the lego away",
      "objective": "",
      "hints": [
        "",
        "",
        ""
      ],
      "intro": [
        {
          "id": "intro-8",
          "title": "Sweeping",
          "speaker": "",
          "text": "Hold T + WASD to sweep tail-first!",
          "artwork": "house"
        }
      ],
      "completion": []
    }
  ]
};
