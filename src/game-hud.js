import { cheeseHint } from './cottage-cheese.js?v=3-heaped-pot';
import { hooverCue, hooverHoldsPlayer } from './hoover-attack.js?v=2-bark-dodge';
import { actionPose, canPerformAction } from './broichan-actions.js?v=13-surfaces';
import { characterNames } from './character-names.js?v=3-stilton-followups';
import { girlsFartAvailable, girlsBlockingLegoSweep, girlsRestrainingPlayer, legoRemaining, roomItemsRemaining } from './girls-encounter.js?v=68-julia-lego-seat';
import { floorCats, blockingCats, isCatBusyInBedroom } from './cat-system.js?v=20-character-fart';
import { familyActors, rugItemsRemaining, FAMILY_PROTOTYPE, GRANDPA_ENTRY_LINE } from './family-system.js?v=24-entry-warning';
import { householdMissionText, livingRoomMissionText, LIVING_ROOM_GUIDANCE } from './living-room-mission.js?v=9-clear-rug';
import { bedroomMissionText } from './bedroom-stealth.js?v=13-bark-dodge';
import { clampCameraZoom } from './camera-zoom.js?v=2-player-centred';

// Presentation reads the current game; it never owns simulation state.
export function createGameHud(runtime) {
  const {
    scenario, tuning, missionStrip, missionTitle, missionHint, missionHintButton, actionButtons,
    controlsPanel, characterReadout, familyReadout, girlsReadout, catsReadout, jamesReadout,
    toleranceValue, toleranceTitle, woodFrictionValue, woodFrictionInput, toleranceFill, toleranceNote,
    debugTimerToggle, progressValue, cameraZoomOutput, statusText, carriedIndicator, carriedName,
    carriedIconContext, carriedIcon, dropButton, jamesPressureMode, requiredItems, completedItems,
    girlsRemainingItems, furnitureRemaining, playerControlLocked, drawCarriedItemIcon,
  } = runtime;

  function updateGuestClock() {
    const { entryClock, entryTime, entryClockLabel, entryClockNote, entryClockStart, state } = runtime;
    if (!entryClock) return;
    const { family } = state;
    const taxi = !scenario && family?.guestPhase === 'travelling'
      && ['opening', 'playing', 'mission-cue'].includes(state.status);
    const entry = family?.guestPhase === 'entrance' && state.status === 'playing'
      && state.cottageCheese?.phase !== 'delivering' && state.cameraCue?.kind !== 'spill';
    entryClock.hidden = !(taxi || entry) || runtime.storyPaused || runtime.editingFurniture || !controlsPanel.hidden;
    if (entryClock.hidden) return;
    const label = taxi ? 'Airport taxi arrives in' : 'Guests come inside in';
    const remaining = taxi ? family.config.granny.arrivalSeconds - family.visitorElapsed : family.entryRemaining;
    const ticks = Math.max(entry ? 1 : 0, Math.ceil(remaining * 10 - 1e-7));
    const seconds = Math.ceil(ticks / 10);
    const time = entry && ticks <= 100 ? `0:${(ticks / 10).toFixed(1).padStart(4, '0')}`
      : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    let mode = 'running', note = '';
    if (!tuning.lornaEnabled || state.debugTimerFrozen || state.status !== 'playing') {
      mode = 'paused';
      note = tuning.lornaEnabled ? 'Timer paused' : 'Practice · paused';
    } else if (entry && family.grandma.mode === 'chatting') {
      mode = 'chat';
      note = `Grandma chatting · ${Math.ceil(family.reprieveRemaining)}s left`;
    } else if (entry && seconds <= FAMILY_PROTOTYPE.entryWarningSeconds) {
      mode = 'urgent';
      note = 'They’re about to come in!';
    } else if (entry && seconds <= 10) {
      mode = 'warning';
      note = 'Last ten seconds!';
    }
    if (entryClock.dataset.state !== mode) entryClock.dataset.state = mode;
    if (entryTime.textContent !== time) entryTime.textContent = time;
    if (entryClockLabel.textContent !== label) entryClockLabel.textContent = label;
    if (entryClockNote.textContent !== note) entryClockNote.textContent = note;
    entryClockStart.hidden = tuning.lornaEnabled || state.debugTimerFrozen;
  }

  function updateHud() {
    const { state, editingFurniture } = runtime;
    const mission = state.livingRoomMission;
    const nextMission = bedroomMissionText(state.bedroomStealth, state.player) ?? householdMissionText(state.householdSequence, {
      legoRemaining: legoRemaining(state.girls), playingGirls: girlsBlockingLegoSweep(state.girls),
      parentsArrived: Boolean(state.family?.pa.arrived && state.family?.grandma.arrived),
    });
    const inspectionCue = scenario === 'stealth' && !nextMission ? {
      title: state.bedroomStealth.config.dialogue.title,
      hint: state.bedroomStealth.config.dialogue.inspectionCue,
    } : null;
    const displayMission = nextMission ?? inspectionCue;
    const spill = state.cottageCheese;
    const visitorsAtDoor = state.family?.guestPhase === 'entrance';
    updateGuestClock();
    const finishPhase = visitorsAtDoor && spill && state.family.hoover.mode === 'finished';
    const patchesLeft = spill?.patches.filter(p => p.remaining > 0).length ?? 0;
    let storyGuidance = runtime.storyGuidance;
    const finishHints = finishPhase && storyGuidance?.taskId === 'finish' ? storyGuidance : null;
    if (finishPhase) {
      const item = requiredItems().find(item => item.state !== 'stored');
      const hint = spill.phase !== 'clean' ? cheeseHint(spill)
        : item ? `Kitchen floor clean. Put away the ${item.label.toLowerCase()}.`
          : runtime.remainingObjectives() ? 'Kitchen floor clean. Finish the remaining chores before Granny and Grandpa come inside.'
            : 'Everything is tidy! Granny and Grandpa are about to come inside.';
      storyGuidance = { taskId: 'finish', title: spill.phase === 'clean' ? 'The kitchen floor is clean'
        : 'Master’s cottage cheese and sauerkraut', hint, hintLevel: finishHints?.hintLevel ?? 0 };
    }
    missionStrip.hidden = (!mission && !displayMission && !storyGuidance) || editingFurniture || spill?.phase === 'delivering' || !['playing', 'mission-cue'].includes(state.status)
      || (!storyGuidance && !displayMission && mission?.complete && mission.completedSeconds > LIVING_ROOM_GUIDANCE.completionSeconds);
    if (mission || displayMission || storyGuidance) {
      const title = characterNames(storyGuidance?.title ?? displayMission?.title ?? livingRoomMissionText(mission, state.furnitureRestoration.jobs));
      const hint = characterNames(storyGuidance?.hint ?? displayMission?.hint ?? mission.hint);
      if (missionTitle.textContent !== title) missionTitle.textContent = title;
      if (missionHint.textContent !== hint) missionHint.textContent = hint;
      const retrievalHint = state.bedroomStealth?.phase === 'retrieving';
      missionHintButton.textContent = !storyGuidance && retrievalHint ? state.bedroomStealth.config.dialogue.showLocation : 'Hint';
      missionHintButton.hidden = storyGuidance ? false : retrievalHint ? Boolean(state.player.carryingId || state.player.forcedReturn)
        : displayMission ? state.householdSequence?.phase !== 'library' || Boolean(state.bedroomStealth && state.bedroomStealth.phase !== 'waiting-for-pa') : mission.complete;
      if (finishPhase && !finishHints) missionHintButton.hidden = true;
      missionHintButton.disabled = state.status === 'mission-cue' || runtime.storyPaused;
      missionStrip.dataset.phase = storyGuidance?.taskId ?? (state.bedroomStealth && state.bedroomStealth.phase !== 'waiting-for-pa' ? state.bedroomStealth.phase : displayMission ? (state.householdSequence?.phase ?? 'waiting-for-pa') : mission?.phase);
      missionStrip.dataset.complete = String(finishPhase ? spill.phase === 'clean' : state.bedroomStealth?.phase === 'delivered' || (!displayMission && mission?.complete));
      missionStrip.dataset.hintLevel = String(storyGuidance?.hintLevel ?? (displayMission ? state.householdSequence?.hintLevel ?? 0 : mission.hintLevel));
      missionStrip.dataset.storyTask = storyGuidance?.taskId ?? '';
    }
    if (runtime.catChallengeStrip) {
      const guidance = runtime.catGuidance;
      runtime.catChallengeStrip.hidden = !guidance;
      if (guidance) {
        runtime.catChallengeStrip.dataset.complete = String(guidance.complete);
        runtime.catChallengeStrip.dataset.progress = JSON.stringify(state.catChallenge);
        if (runtime.catChallengeTitle.textContent !== guidance.title) runtime.catChallengeTitle.textContent = guidance.title;
        if (runtime.catChallengeHint.textContent !== guidance.hint) runtime.catChallengeHint.textContent = guidance.hint;
        runtime.catChallengeHintButton.hidden = state.catChallenge.recruited || guidance.complete;
        runtime.catChallengeHintButton.disabled = state.status !== 'playing' || runtime.storyPaused;
      }
    }
    if (runtime.missionContext) {
      let context = '';
      if (storyGuidance) {
        const task = storyGuidance.taskId;
        if (state.householdSequence?.phase === 'library-gathering') context = state.legoChapter
          ? 'The girls are gathering in the Reading Room to tip the Lego out. F unlocks after the automatic Stilton fart.'
          : 'The girls are gathering in the library. Fart is available in this later-stage inspection.';
        else if (task === 'rug' && mission) context = mission.itemsOnRug === 1
          ? '1 item remains on the rug.' : `${mission.itemsOnRug} items remain on the rug.`;
        else if (task === 'ask-master') context = 'Master is on his phone. Catch his eye in clear view.';
        else if (task === 'recruit-master') context = state.james?.recruited
          ? 'Master is putting his phone away and getting up.' : 'The rug is clear. Catch Master’s eye.';
        else if (task === 'furniture' || task === 'kitty-interference') {
          const repairsLeft = furnitureRemaining();
          const clutterLeft = mission?.remainingItems ?? 0;
          if (repairsLeft === 0) {
            if (clutterLeft > 0) context = clutterLeft === 1 ? '1 item still needs putting away.'
              : `${clutterLeft} items still need putting away.`;
          } else if (['phone', 'ponder'].includes(mission?.phase)) context = 'Master has stopped. Catch his eye again to get him working.';
          else context = `${repairsLeft} pieces of furniture still need righting.`;
        } else if (task === 'lego') context = `${legoRemaining(state.girls)} Lego blocks remain outside the tub.`;
        else if (task === 'family' && !state.family?.pa.arrived) context = 'Grandma and Grandmaster Pa are on their way to the east lobby.';
        else if (task === 'dyson' && nextMission && (state.player.carryingId || state.player.forcedReturn
          || state.bedroomStealth.girlAlert || state.bedroomStealth.objectDropped)) context = nextMission.hint;
      }
      if (visitorsAtDoor) {
        const family = state.family;
        const grandma = family.grandma.mode === 'chatting'
          ? 'Grandma is keeping them talking.'
          : family.grandma.mode === 'to-guests' ? 'Grandma is running to the entrance.'
          : family.grandma.calledForGuests ? 'Grandma has finished chatting.'
          : family.grandma.arrived && family.pa.recruited ? 'Face Grandma and press B or Triangle to send her to chat.' : '';
        const atEntrance = family.grandpa.speech === GRANDPA_ENTRY_LINE && family.grandpa.speechRemaining > 0
          && family.grandma.mode !== 'chatting'
          ? `Grandpa calls from the entrance, “${GRANDPA_ENTRY_LINE}”`
          : 'Airport taxi here. Granny and Grandpa are at the entrance.';
        context = [context, finishHints?.hintLevel > 0 ? finishHints.hint : '', atEntrance, grandma,
          spill?.phase === 'spilled' ? `${patchesLeft} kitchen ${patchesLeft === 1 ? 'patch' : 'patches'} left.` : ''].filter(Boolean).join(' ');
      }
      runtime.missionContext.hidden = !context;
      if (runtime.missionContext.textContent !== context) runtime.missionContext.textContent = context;
    }
    if (runtime.missionLocationButton) {
      const button = runtime.missionLocationButton;
      button.hidden = !storyGuidance || state.bedroomStealth?.phase !== 'retrieving'
        || Boolean(state.player.carryingId || state.player.forcedReturn);
      button.textContent = state.bedroomStealth?.config.dialogue.showLocation ?? 'Show Dyson';
      button.disabled = state.status !== 'playing' || runtime.storyPaused;
    }
    if (state.bedroomStealth) {
      missionStrip.dataset.retrieval = JSON.stringify({ phase: state.bedroomStealth.phase,
        detections: state.bedroomStealth.detections, returns: state.bedroomStealth.returns,
        item: state.looseItems.find(item => item.id === state.bedroomStealth.config.item.id) });
    }
    if (state.legoChapter) missionStrip.dataset.legoChapter = JSON.stringify(state.legoChapter);
    missionStrip.dataset.legoPhase = state.legoChapter?.phase ?? '';
    const actionBlocked = state.cottageCheese?.retchRemaining > 0 || ['eat', 'cleanup'].includes(state.legoChapter?.phase) || state.player.fartFright || runtime.storyPaused || editingFurniture || state.status !== "playing" || !controlsPanel.hidden || !canPerformAction(state.player) || hooverHoldsPlayer(state.family);
    const fartEnabled = girlsFartAvailable(state.girls);
    for (const button of actionButtons) {
      if (button.dataset.dogAction === 'bark') {
        const hoover = state.family?.hoover;
        button.hidden = !hoover || !['warning', 'operating'].includes(hoover.mode);
        button.disabled = actionBlocked || !['windup', 'bark', 'rest'].includes(hoover?.challenge.phase);
        continue;
      }
      const fartUnavailable = button.dataset.dogAction === "fart" && (!fartEnabled || state.girls.fartSupply <= 0);
      const heldByCharacter = Boolean(state.girls?.cuddledBy) || girlsRestrainingPlayer(state.girls);
      const cuddleBlocked = heldByCharacter && button.dataset.dogAction !== "fart";
      button.hidden = button.dataset.dogAction === "fart" && !fartEnabled;
      button.disabled = actionBlocked || fartUnavailable || cuddleBlocked;
      button.setAttribute("aria-pressed", String(state.player.action?.kind === button.dataset.dogAction));
    }
    if (scenario === "character") {
      characterReadout.hidden = false;
      const pose = actionPose(state.player.action);
      characterReadout.textContent = `Character practice · timer frozen: ${state.debugTimerFrozen ? "yes" : "no"} · ${pose.kind} · (${Math.round(state.player.x)}, ${Math.round(state.player.y)})`;
    }
    updateJamesHud();
    updateGirlsHud();
    updateCatsHud();
    updateFamilyHud();
    const catQa = scenario === 'cats';
    const total = catQa ? (state.cats?.requiredCatIds.length ?? 0) : state.originalItemCount;
    const complete = catQa ? (state.cats?.handledCatIds.length ?? 0)
      : total - girlsRemainingItems();
    toleranceValue.textContent = tuning.lornaEnabled ? `${Math.ceil(state.tolerance)}%` : "OFF";
    toleranceTitle.textContent = tuning.lornaEnabled ? "Mistress’s window of tolerance" : `Practice · wood friction ${tuning.woodFriction.toFixed(2)}×`;
    woodFrictionValue.textContent = `${tuning.woodFriction.toFixed(2)}×`;
    woodFrictionInput.setAttribute("aria-valuetext", `${tuning.woodFriction.toFixed(2)} times original wood friction`);
    toleranceFill.style.width = `${Math.max(0, state.tolerance)}%`;
    toleranceNote.textContent = `${state.debugTimerFrozen ? "DEBUG — timer frozen. " : ""}Tolerance drain: ${state.toleranceDrainRate.toFixed(1)}%/s · ${total - complete} ${catQa ? 'cats await Lucy' : 'items remain'}`;
    if (state.family) toleranceNote.textContent += ` · rug ${state.family.hoover.mode === 'finished' ? 'clean' : 'needs hoovering'}`;
    if (state.family?.grandma.mode === 'chatting') toleranceNote.textContent += ' · Grandma is keeping the visitors talking';
    if (!tuning.lornaEnabled) toleranceNote.textContent = state.family
      ? 'Practice — tolerance and the guest entry clock are paused. The household keeps moving.'
      : 'Mistress off — free practice. Patrol, forced returns and tolerance countdown are disabled.';
    debugTimerToggle.disabled = !tuning.lornaEnabled;
    debugTimerToggle.classList.toggle("is-frozen", state.debugTimerFrozen);
    debugTimerToggle.setAttribute("aria-pressed", String(state.debugTimerFrozen));
    debugTimerToggle.textContent = state.debugTimerFrozen
      ? "Debug: resume tolerance timer"
      : "Debug: freeze tolerance timer";
    const furnitureCount = state.furnitureRestoration?.jobs.length ?? 0;
    progressValue.textContent = `${complete + furnitureCount - furnitureRemaining()} / ${total + furnitureCount}`;
    cameraZoomOutput.value = `${Math.round(clampCameraZoom(state.cameraZoom) * 100)}%`;
    cameraZoomOutput.textContent = cameraZoomOutput.value;
    const cuddlingGirl = state.girls?.girls.find(girl => girl.id === state.girls.cuddledBy);
    const cuddleMessage = cuddlingGirl ? Number.isFinite(state.girls.cuddleRemaining)
      ? `${cuddlingGirl.label} is cuddling Broichan. Released in ${Math.ceil(Math.max(0, state.girls.cuddleRemaining - 1e-8))}s.${fartEnabled && state.girls.fartSupply > 0 ? ' Press F to escape sooner.' : ''}`
      : `${cuddlingGirl.label} is cuddling Broichan. Press F to escape.` : state.player.fartFright
        ? 'His own fart startled Broichan! He spins round to investigate.' : state.message;
    let caption = cuddleMessage;
    const delivery = state.cottageCheese?.phase === 'delivering' && state.cottageCheese.delivery;
    if (delivery?.blockedSeconds > 2) caption = 'Master is waiting for a clear path. Give him room to pass.';
    if (delivery?.speechLeft > 0) caption = `Master says, “${state.james.speech}”`;
    if (state.lorna?.kitchenSpeech) caption = `Mistress says, “${state.lorna.kitchenSpeech.text}”`;
    if (statusText.textContent !== caption) statusText.textContent = caption;
    const carriedItem = state.looseItems.find((item) => item.id === state.player.carryingId);
    carriedIndicator.classList.toggle("is-empty", !carriedItem);
    carriedIndicator.setAttribute("aria-label", carriedItem ? `Held item: ${carriedItem.label}` : "Held item: empty");
    if (carriedItem) {
      carriedName.textContent = carriedItem.label;
      if (carriedIndicator.dataset.itemId !== carriedItem.id) {
        drawCarriedItemIcon(carriedItem);
        carriedIndicator.dataset.itemId = carriedItem.id;
      }
    } else {
      carriedName.textContent = "";
      carriedIconContext.clearRect(0, 0, carriedIcon.width, carriedIcon.height);
      delete carriedIndicator.dataset.itemId;
    }
    dropButton.disabled = state.status !== "playing" || !controlsPanel.hidden || playerControlLocked() || !state.player.carryingId;
  }

  function updateFamilyHud() {
    const { state } = runtime;
    const family = state.family;
    familyReadout.hidden = !family;
    if (!family) return;
    const { pa, grandma, hoover } = family;
    const rugCount = rugItemsRemaining(family, state.looseItems).length;
    familyReadout.textContent = `GRANDMA & GRANDMASTER PA · Mistress’s parents\n${pa.arrived
      ? `Grandmaster Pa: ${pa.waitingForRoute ? 'waiting for a clear route' : pa.mode}${pa.recruited ? '' : ' — face him and press B'}`
      : 'Grandma and Grandmaster Pa are in the lobby'} · rug: ${rugCount} loose items · hoover: ${hoover.mode}\nGrandma: ${grandma.mode}${family.guestPhase === 'entrance' && grandma.mode === 'helping-lorna' && !grandma.calledForGuests ? ' — face her in the kitchen and press B' : ''} · ${family.guestPhase === 'inside' ? 'Granny and Grandpa have come inside' : family.guestPhase === 'entrance' ? 'Airport taxi here · guests at the entrance' : 'Granny and Grandpa are coming by airport taxi'}\nMistress is stirring a saucepan for the visitors. ${hooverCue(family)}`;
    familyReadout.dataset.guestPhase = family.guestPhase;
    familyReadout.dataset.paMode = pa.mode;
    familyReadout.dataset.paRecruited = String(pa.recruited);
    familyReadout.dataset.grandmaMode = grandma.mode;
    familyReadout.dataset.grandmaCalled = String(grandma.calledForGuests);
    familyReadout.dataset.hoover = hoover.mode;
    familyReadout.dataset.reprieveUsed = String(family.reprieveUsed);
    familyReadout.dataset.attackCount = String(hoover.challenge.attempts);
    familyReadout.dataset.hooverPhase = hoover.challenge.phase;
    familyReadout.dataset.goodDodges = String(hoover.challenge.successes);
    familyReadout.dataset.actorPositions = JSON.stringify(familyActors(family).map(actor => ({ id: actor.id, x: actor.x, y: actor.y })));
  }

  function updateGirlsHud() {
    const { state } = runtime;
    const encounter = state.girls;
    girlsReadout.hidden = !encounter;
    if (!encounter) return;
    const modes = Object.fromEntries(encounter.girls.map(girl => [girl.id, girl.mode]));
    const cuddle = encounter.cuddledBy
      ? ` · ${encounter.girls.find(girl => girl.id === encounter.cuddledBy)?.label ?? encounter.cuddledBy} is cuddling Broichan`
      : "";
    const restraint = encounter.playCirclePush
      ? ` · ${encounter.girls.find(girl => girl.id === encounter.playCirclePush.girlId)?.label ?? 'A girl'} is pushing Broichan out`
      : '';
    const lucy = encounter.girls.find(girl => girl.id === 'lucy');
    const targetCatId = encounter.lucyCall?.targetCatId ?? lucy?.catTask?.targetCatId
      ?? lucy?.carriedToRoomCatId ?? '';
    const targetCatLabel = state.cats?.cats.find(cat => cat.id === targetCatId)?.label ?? targetCatId;
    const activityLabel = girl => ({
      'chasing-cuddle': 'chasing Broichan for a cuddle',
      'roaming-to-destination': `roaming to ${girl.roamTargetLabel ?? 'another room'}`,
      'approaching-couch': 'heading for the couch',
      'couch-flipping': 'forward-flipping over the couch',
      'couch-sitting': 'sitting on the couch',
      'couch-standing-up': 'getting up from the couch',
    })[girl.mode] ?? girl.mode;
    const title = encounter.config.hudTitle ?? 'THE GIRLS';
    const summary = encounter.config.id === 'cats'
      ? `${state.cats?.handledCatIds.length ?? 0} / ${state.cats?.requiredCatIds.length ?? 0} cats helped`
      : `${girlsBlockingLegoSweep(encounter)} still playing with Lego · ${legoRemaining(encounter)} Lego · ${roomItemsRemaining(encounter)} room items · ${requiredItems().length - completedItems().length} dropped items`;
    girlsReadout.textContent = `${title}\n${encounter.girls.map(girl => `${girl.label}: ${girl.waitingForRoute ? "waiting for a clear route" : activityLabel(girl)}${girl.roomItemsRemaining ? ` (${girl.roomItemsRemaining} room items)` : ''}`).join(" · ")}\n${summary}${targetCatId ? ` · Lucy target: ${targetCatLabel}` : ''}${cuddle}${restraint}`;
    girlsReadout.dataset.girlIds = encounter.girls.map(girl => girl.id).join(",");
    girlsReadout.dataset.modes = JSON.stringify(modes);
    girlsReadout.dataset.cuddledBy = encounter.cuddledBy ?? "";
    girlsReadout.dataset.cuddleRemaining = encounter.cuddleRemaining === null ? '' : String(encounter.cuddleRemaining);
    girlsReadout.dataset.cuddleDuration = encounter.cuddleDuration === null ? '' : String(encounter.cuddleDuration);
    girlsReadout.dataset.cuddleCooldown = String(encounter.cuddleReleaseRemaining);
    girlsReadout.dataset.restrainedBy = encounter.playCirclePush?.girlId ?? '';
    girlsReadout.dataset.girlsRemaining = String(girlsBlockingLegoSweep(encounter));
    girlsReadout.dataset.legoRemaining = String(legoRemaining(encounter));
    girlsReadout.dataset.roomItemsRemaining = String(roomItemsRemaining(encounter));
    girlsReadout.dataset.droppedItemsRemaining = String(requiredItems().length - completedItems().length);
    girlsReadout.dataset.complete = String(encounter.complete);
    girlsReadout.dataset.lucyTargetCatId = targetCatId;
    girlsReadout.dataset.lucyCall = encounter.lucyCall ? String(encounter.lucyCall.elapsed) : '';
  }

  function updateCatsHud() {
    const { state } = runtime;
    const system = state.cats;
    catsReadout.hidden = !system;
    if (!system) return;
    const lucy = state.girls?.girls.find(girl => girl.id === 'lucy');
    const targetCatId = state.girls?.lucyCall?.targetCatId ?? lucy?.catTask?.targetCatId
      ?? lucy?.carriedToRoomCatId ?? '';
    const targetCatLabel = system.cats.find(cat => cat.id === targetCatId)?.label ?? targetCatId;
    const houseCatHelper = state.girls?.config.id === 'house-cats';
    const unsettledCats = system.cats.some(cat => cat.mode !== 'cuddling-in-room' && !isCatBusyInBedroom(cat));
    const modes = Object.fromEntries(system.cats.map(cat => [cat.id, cat.mode]));
    const positions = Object.fromEntries(system.cats.map(cat => [cat.id, {
      x: Math.round(cat.x), y: Math.round(cat.y), waiting: cat.waitingForRoute,
      blockedBy: cat.blockedById ?? '', surface: cat.surface,
      furnitureId: cat.mode === 'cuddling-in-room'
        ? cat.cuddleFurnitureSpot?.furnitureId ?? ''
        : cat.surface === 'furniture'
        ? cat.furnitureRestSpots?.[cat.activeFurnitureSpotIndex]?.furnitureId ?? cat.cuddleFurnitureSpot?.furnitureId ?? ''
        : cat.routeTarget?.kind === 'furniture-return' ? cat.routeTarget.furnitureId : '',
    }]));
    const lucyActivity = state.girls?.lucyCall
      ? state.girls.lucyCall.committed ? 'finding a route to the cat' : 'listening for Broichan'
      : lucy?.carriedToRoomCatId
        ? 'taking the cat to her room'
      : ({
        'going-to-cat': 'coming to the cat',
        'collecting-cat': 'picking up the cat',
        'carrying-cat': 'carrying the cat to her room',
      })[lucy?.mode] ?? lucy?.mode;
    const optionalGuidance = runtime.catGuidance;
    const helperLine = houseCatHelper && optionalGuidance
      ? `\nLucy: ${lucyActivity}${targetCatLabel ? ` · helping ${targetCatLabel}` : ''} · ${optionalGuidance.hint}`
      : houseCatHelper
      ? `\nLucy: ${lucyActivity}${targetCatLabel ? ` · helping ${targetCatLabel}` : ''}${targetCatId ? '' : unsettledCats
        ? state.girls.catHelpUnlocked === false || legoRemaining(state.girls) > 0
          ? ['packed', 'gathering'].includes(state.girls.legoStage)
            ? ' · Lucy will help with cats after the library task.'
            : ' · Lucy is with the Lego; clear it before calling her to a cat.'
          : ' · Hold C near a cat to snort and whine for Lucy.'
        : ' · All three cats have been helped.'}`
      : targetCatId ? `\nLucy target: ${targetCatLabel}` : '';
    catsReadout.textContent = `CATS\n${system.cats.map(cat => `${cat.label}: ${cat.waitingForRoute
      ? 'waiting for a clear route' : isCatBusyInBedroom(cat) ? 'busy in Lucy’s bedroom'
        : cat.mode === 'cuddling-in-room' ? 'cuddling with Lucy'
        : cat.surface === 'furniture' ? `resting on ${cat.furnitureRestSpots?.[cat.activeFurnitureSpotIndex]?.label ?? 'furniture'}`
          : cat.mode === 'returning-to-furniture'
            ? `finding ${cat.furnitureRestSpots?.[cat.routeTarget?.furnitureSpotIndex]?.label ?? 'a perch'}`
            : cat.mode}`).join(' · ')}${helperLine}`;
    catsReadout.dataset.catIds = system.cats.map(cat => cat.id).join(',');
    catsReadout.dataset.modes = JSON.stringify(modes);
    catsReadout.dataset.positions = JSON.stringify(positions);
    catsReadout.dataset.lucyTargetCatId = targetCatId;
    catsReadout.dataset.groundedCats = String(floorCats(system).length);
    catsReadout.dataset.perchedBlockers = String(blockingCats(system).length);
    catsReadout.dataset.settled = String(system.cats.filter(cat => cat.mode === 'cuddling-in-room').length);
    catsReadout.dataset.busy = String(system.cats.filter(isCatBusyInBedroom).length);
  }

  function updateJamesHud() {
    const { state, jamesEncounter } = runtime;
    const james = state.james;
    jamesReadout.hidden = !james;
    if (!james) return;
    const hints = {
      lounging: "Master is lying on the sofa, feet to the west. Face him and flash B to activate him.",
      "getting-up": james.waitingToStand
        ? "Master is waiting for Broichan to move before getting off the sofa."
        : "The bum-tache worked. Master is getting off the sofa to help.",
      obstruct: "Master is in the way. Face him, press B, and wait for the light.",
      reaction: james.speech,
      seeking: "Master is choosing something to put away. Don't block his route.",
      pondering: "Master is stuck pondering. Approach, face him and flash B to get him moving.",
      storing: "He’s putting it away. Leave the passage clear.",
      "after-store": "That item is away. Master pauses before choosing what to do next.",
      distracted: "He’s stopped to look at his phone! Face him and flash B again.",
      'household-roaming': 'Master has jobs in the reading/music room and back corridor. Slip past while he is occupied.',
      'household-task': 'Master is occupied with a household job. His sight follows where he actually faces.',
      'hearing-girl-call': 'A girl called Master. Hide under highlighted furniture with C, or get clear!',
      'answering-girl-call': 'Master is going to where the girl saw Broichan.',
      'checking-girl-report': 'Master is checking the reported spot. Stay out of his sight.',
      'intervening-bedroom-wing': 'Master is sending Broichan back through the permitted doorway.',
      idle: "Master is looking for more loose items to put away.",
    };
    jamesReadout.textContent = `MASTER · ${james.completedCount} put away\n${hints[james.mode] ?? james.speech}`;
    if (scenario === "james") {
      jamesReadout.textContent += `\n${jamesEncounter.label}${jamesPressureMode ? " · TIME PRESSURE" : ""} · Recruit → leave him working → watch for stuck pondering or phone use`;
    }
    if (state.status === "success") {
      jamesReadout.textContent = `MASTER · ${james.completedCount} put away\nEverything is stored. Press Shift+R to play again.`;
    }
    // Read-only, DOM-visible encounter telemetry for the dedicated play check.
    jamesReadout.dataset.mode = james.mode;
    jamesReadout.dataset.fartFright = JSON.stringify(state.player.fartFright ?? null);
    jamesReadout.dataset.facing = JSON.stringify(james.facing);
    jamesReadout.dataset.bedroomWatch = JSON.stringify(james.bedroomWatch ?? null);
    jamesReadout.dataset.completed = String(james.completedCount);
    jamesReadout.dataset.playerX = String(Math.round(state.player.x));
    jamesReadout.dataset.playerY = String(Math.round(state.player.y));
    jamesReadout.dataset.jamesX = String(Math.round(james.x));
    jamesReadout.dataset.jamesY = String(Math.round(james.y));
    jamesReadout.dataset.milestones = JSON.stringify(james.milestones);
  }

  return { updateHud, updateFamilyHud, updateGirlsHud, updateCatsHud, updateJamesHud };
}
