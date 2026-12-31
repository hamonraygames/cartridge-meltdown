# Last Corner: Shape Up!

The world is being rounded off. You are the last thing with corners. A one-button 3D shoot-'em-up. Play: https://hamonraygames.github.io/cartridge-meltdown/

- Tap / click / Space: flip direction and fire. You only shoot when you flip.
- **Dodge red spikes.** Gold coins are prizes: touch one and it fires a beam, and three make a shield. A gem coin is a whole shield, an ice coin freezes everyone.
- **Bowling.** Knocked-out enemies tumble into the others. Five in a row is a strike.
- **Keep cool.** Tap too fast and your gun overheats and only sputters. Glide for a moment and the next shot hits harder.
- **Giant.** Every seventh bird you beat turns into food. Five snacks fill your belly and make you giant for four seconds: charge through everything, and spikes turn into fruit. You can leave the last bite for later.
- **Watch your back.** Stay on one spot for too long and something from this world comes rolling at you from behind.
- **The risky ball.** Once in every world. Tap just before it hits and it wipes the screen. Too early or too late and it wipes you. Or let it pass.
- **No guns.** Late in every world your gun is put away and you fly, or swim, through a row of gaps.
- **As hard as you are good.** With few corners left the game gives you more room and more hearts. Stay near the full shape and it goes hardcore: faster spikes, lasers that cost two corners, and more points.
- **Last Corner.** The hit that would end your run freezes time. Tap when the ring turns green to survive it. One chance per boss.
- Clear a whole wave for a fruit trail. Shoot a weapon badge to change it (spread, thunder, rockets, shockwave, boomerang, twin), then catch it. Also look out for lives, shields, magnets, TNT, slow motion and double score.
- **Costumes.** Catch one to change what your button does: the commando's gun fires by itself, the samurai dashes and slashes, the ninja's kunai stick and then burst, the chef bats spikes back as fried eggs, the cowboy ropes enemies and throws them.
- **From around the world.** Crack a checked cloth from Yazd, raise palace columns, pull the flying carpet, hang a piñata or let a paper dragon eat the spikes. What is from where you are turns up first, but everyone can catch everything. The place is guessed on your own device, and the daily run is the same for all.
- **Combos.** Each weapon has a partner among the upgrades. Own both and it turns into something silly, like a party cannon. A door shows its partner in the corner, and a matching star glows.
- **Flock games.** Once in every world the birds play an old game with you: they march in step, build a wall of crates, or eat your fruit trail.
- **Costumes.** Eleven of them, each with its own use for your one button: a piano from the Don, a slipper from Grandma, a Viking longship.
- **Absolute cinema.** Beat a boss and the critics have their say.
- **Groove.** Tap on the beat eight times in a row and your shots heat up for as long as you keep it going.
- **S-H-A-P-E.** Catch the five letters in one run for a jackpot.
- **Capsule machine.** Catch the token a gunship drops. When the run ends, each one buys a prize: fruit, a sticker, a head start or a second chance.
- **Stickers.** Capsules hold stickers, a page of six per world. The last one on each page comes from its boss.
- **Know your enemies.** Totems stack, tortoises hide in their shell, jellies split, penguins charge, gifts throw bombs, pixel bugs teleport. Soap slips away when hit, puffins blow bubbles around their friends, plungers leap from floor to ceiling. Skeletons get up again, spiders drop to your row, cauldrons cook up bats, cobras pop out of the sand, sphinxes take aim, dough rises until it bursts, stool pigeons tell the laser where you are, that is not a violin in the violin case, balloon dogs spring a leak and zoom off, and one light switch turns the whole room over. Stop the bandit before it runs off with the fruit.
- **Doors.** After every gunship and boss, two doors fly in. The one you fly through upgrades you for the rest of the run: buddies, lightning, wall booms and more. The flock gets a little tougher with each one.
- Three goals at a time pay out bonus fruit.
- **Pick your route.** A run is four worlds, each with a gunship to take apart and a boss. It starts in the stone age and ends in the meltdown; after a boss, the doors also choose the world in between: disco, Poultry Claus, bath time, the spooky roost, the valley of the wings, the bad bakery, a chicken mafia restaurant, a clown circus or a bat house where the furniture is on the ceiling. How hard it gets depends on how far you are, not on the world.
- **Dress up.** The wardrobe on the title has characters, hats, hair, glasses, clothes, trails and pals. Playing unlocks them all, and they only change how you look. Three can only be won in the holiday season.
- Every boss gives your one button a new job: bat an egg back, play upside down, don't tap at all, tap like mad, pump up a rubber duck without popping it, knock back in rhythm, keep your eye on the golden egg, stack pancakes on a goose, pet the Don's cat, balance a tower of clowns, or work out which way is up.
- Daily run: the same doors and waves for everyone, with a new twist each day.
- P or Esc pauses, S mutes. Settings: music, sound, vibration, screen shake, reset progress.

- Holiday season: from 1 December to 6 January everyone wears a hat, runs start in the snow, a sleigh drops treats, and there is a present a day. `?holiday=1` and `?holiday=0` turn it on and off.

Run locally: `python3 -m http.server`, then open http://localhost:8000.

Check the difficulty with bots: `node test/bot.mjs`, or `node test/bot.mjs 12 all 4,1` for one route. Check that every wave ends: `node test/waves.mjs`, and that the doors offer two worlds: `node test/doors.mjs`, and that every obstacle course can be passed: `node test/fair.mjs` (Node 24 or newer)

Android app (`android/` wraps this same game, offline): `cd android && ./gradlew bundleRelease assembleRelease`. Signing needs `android/upload.jks` and `android/key.properties`, which are not in git. Raise `versionCode` in `android/app/build.gradle` for every upload.

Rebuild the models and icons with Blender: `blender -b -P assets/build_models.py`, and `assets/build_worlds.py` and `assets/build_worlds2.py` for the worlds that load after the title screen, and `assets/build_wardrobe.py` for the wardrobe

Built by Hamonray Games.
