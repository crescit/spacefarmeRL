#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const offlineOnly = process.argv.includes('--offline');
const offline = [
  'tests/verify_calendar.mjs',
  'tests/verify_cooking.mjs',
  'tests/verify_aliens.mjs',
  'tests/verify_story.mjs',
  'tests/verify_codex_lore.mjs',
  'tests/verify_rumors.mjs',
  'tests/verify_reckoning.mjs',
  'tests/verify_determinism.mjs',
  'tests/verify_energy.mjs',
  'tests/verify_festival_day.mjs',
  'tests/verify_friendship.mjs',
  'tests/verify_birthdays.mjs',
  'tests/verify_mechanics.mjs',
  'tests/verify_narrative.mjs',
  'tests/verify_narrative_stats.mjs',
  'tests/verify_npc_ai.mjs',
  'tests/verify_persistence.mjs',
  'tests/verify_quest_client.mjs',
  'tests/verify_quests.mjs',
  'tests/verify_reflection.mjs',
  'tests/verify_rl_env.mjs',
  'tests/verify_screens_wired.mjs',
  'tests/verify_heart_events.mjs',
  'tests/verify_audio.mjs',
  'tests/verify_sprites.mjs',
  'tests/verify_textures.mjs',
  'tests/verify_esm_boundary.mjs',
  'tests/verify_message_registry.mjs',
  'tests/verify_spectator.mjs',
  'tests/verify_ship.mjs',
  'tests/verify_hotbar_wired.mjs',
  'tests/verify_hud_clock.mjs',
  'tests/verify_hud_clean.mjs',
  'tests/verify_weather_wired.mjs',
  'tests/verify_art_crops.mjs',
  'tests/verify_art_icons.mjs',
  'tests/verify_art_ui.mjs',
  'tests/verify_art_weather.mjs',
  'tests/verify_art_swing.mjs',
  'tests/verify_clock.mjs',
  'tests/verify_forage.mjs',
  'tests/verify_forage_rules.mjs',
  'tests/verify_forage_wired.mjs',
  'tests/verify_weather.mjs',
  'tests/verify_hotbar.mjs',
  'tests/verify_inventory_grid.mjs',
  'tests/verify_weather_rules.mjs',
  'tests/verify_shipping_rules.mjs',
  'tests/verify_seed_packets.mjs',
  'tests/verify_debris.mjs',
  'tests/verify_debris_wired.mjs',
  'tests/verify_sprinklers.mjs',
  'tests/verify_pass_out.mjs',
  'tests/verify_birthday_ui.mjs',
  'tests/verify_juice.mjs',
  'tests/verify_juice_wired.mjs',
  'tests/verify_sound_pass.mjs',
  'tests/verify_hint_bar.mjs',
  'tests/verify_labels.mjs',
  'tests/verify_inventory_drag.mjs',
  'tests/verify_fishing_game.mjs',
  'tests/verify_fishing_wired.mjs',
  'tests/verify_footstep_tile.mjs',
  'tests/verify_ship_reachable.mjs',
  'tests/verify_ship_layout.mjs',
  'tests/verify_walk_smoke_wired.mjs',
  'tests/verify_farm_coords.mjs',
  'tests/verify_pack_input.mjs',
  'tests/verify_one_press.mjs',
  'tests/verify_intro_polish.mjs',
  'tests/verify_hud_layers.mjs',
  'tests/verify_cast_anywhere.mjs',
  'tests/verify_ship_flow.mjs',
  'tests/verify_planet_bodies.mjs',
  'tests/verify_mines.mjs',
  'tests/verify_mines_wired.mjs',
  'tests/verify_skills.mjs',
  'tests/verify_skills_wired.mjs',
];
const live = [
  'tests/verify_cooking_wire.mjs',
  'tests/verify_shop_ge_wire.mjs',
  'tests/verify_night_wire.mjs',
  'tests/verify_presence.mjs',
  'tests/verify_e2e_live.mjs',
];

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited ${code ?? signal}`));
    });
  });
}

async function waitForHealth(url, child) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null) throw new Error('game server exited before becoming healthy');
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await delay(100);
  }
  throw new Error(`timed out waiting for ${url}`);
}

let server;
try {
  for (const file of offline) {
    console.log(`\n=== ${file} ===`);
    await run(process.execPath, [file]);
  }
  console.log('\n=== rl/smoke.cjs ===');
  await run(process.execPath, ['rl/smoke.cjs', '8']);

  if (!offlineOnly) {
    server = spawn(process.execPath, ['server.js'], {
      stdio: ['ignore', 'pipe', 'inherit'],
      env: { ...process.env, PORT: '8900', LOG_LEVEL: 'warn' },
    });
    server.stdout.on('data', (chunk) => process.stdout.write(chunk));
    await waitForHealth('http://127.0.0.1:8900/health', server);
    for (const file of live) {
      console.log(`\n=== ${file} ===`);
      await run(process.execPath, [file]);
    }
  }
  console.log(`\nAll ${offlineOnly ? 'offline ' : ''}checks passed.`);
} finally {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => server.once('exit', resolve)),
      delay(2000).then(() => server.kill('SIGKILL')),
    ]);
  }
}
