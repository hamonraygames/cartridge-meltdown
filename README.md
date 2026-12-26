# Last Corner: Shape Up!

The world is being rounded off. You are the last thing with corners. A one-button 3D shoot-'em-up. Play: https://hamonraygames.github.io/cartridge-meltdown/

- Tap / click / Space: flip direction and fire. You only shoot when you flip.
- **Dodge red spikes.** Only gold coins can be flipped back: they fire a beam, and three make a shield. A gem coin is a whole shield, an ice coin freezes everyone.
- **Bowling.** Knocked-out enemies tumble into the others. Five in a row is a strike.
- **Giant.** Fill the bolt and charge through everything. Spikes turn into fruit.
- **Last Corner.** The hit that would end your run freezes time. Tap when the ring turns green to survive it. One chance per boss.
- Clear a whole wave for a fruit trail. Shoot a weapon badge to change it (spread, thunder, rockets, shockwave, boomerang, twin), then catch it. Also look out for lives, shields, magnets, TNT, slow motion and double score.
- **Costumes.** Catch one to change what your button does: the commando's gun fires by itself, the samurai dashes and slashes, the ninja's kunai stick and then burst, the chef bats spikes back as fried eggs, the cowboy ropes enemies and throws them.
- **S-H-A-P-E.** Catch the five letters in one run for a jackpot.
- **Capsule machine.** Catch the token a gunship drops. When the run ends, each one buys a prize: fruit, a sticker, a head start or a second chance.
- **Stickers.** Capsules hold 24 stickers, a page per world. The last one on each page comes from its boss.
- **Know your enemies.** Totems stack, tortoises hide in their shell, jellies split, penguins charge, gifts throw bombs, pixel bugs teleport. Stop the bandit before it runs off with the fruit.
- **Doors.** After every gunship and boss, two doors fly in. The one you fly through upgrades you for the rest of the run: buddies, lightning, wall booms and more. The flock gets a little tougher with each one.
- Three goals at a time pay out bonus fruit.
- Four worlds, each with a gunship to take apart and a boss. Fruit unlocks hats.
- Every boss gives your one button a new job: bat an egg back, play upside down, don't tap at all, or tap like mad.
- Daily run: the same waves for everyone, with a new twist each day.
- P or Esc pauses, S mutes. Settings: music, sound, vibration, screen shake, reset progress.

Run locally: `python3 -m http.server`, then open http://localhost:8000.

Check the difficulty with bots: `node test/bot.mjs`. Check that every wave ends: `node test/waves.mjs` (Node 24 or newer)

Android app (`android/` wraps this same game, offline): `cd android && ./gradlew bundleRelease assembleRelease`. Signing needs `android/upload.jks` and `android/key.properties`, which are not in git. Raise `versionCode` in `android/app/build.gradle` for every upload.

Rebuild the models and icons with Blender: `blender -b -P assets/build_models.py`

Built by Hamonray Games.
