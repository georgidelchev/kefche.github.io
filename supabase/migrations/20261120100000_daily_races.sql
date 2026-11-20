-- Phase 14 step 13: the daily challenge rotates through Phase 14's
-- single-player races as well (18 games): Bird Hop, Sky Jumper, Downhill
-- Ski, Falling Blocks (without garbage lines, a rooms-only option) and
-- Basketball Shots. Each is played with every option set, as submit-match
-- requires. Days already made keep their game; the rotation from here on
-- follows the new length.
insert into private.daily_rotation (position, game_id, game_version, config) values
  (13, 'bird-hop', 1, '{}'),
  (14, 'sky-jumper', 1, '{}'),
  (15, 'downhill-ski', 1, '{}'),
  (16, 'falling-blocks', 1, '{"garbage": false}'),
  (17, 'basketball-shots', 1, '{}');
