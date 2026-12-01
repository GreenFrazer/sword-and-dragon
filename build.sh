#!/bin/sh
# Assemble src/ parts into the single-file game (index.html)
cd "$(dirname "$0")/src" && cat p0_head.html p1_core.js p2_logic.js p2b_village.js p3_sim.js p4_render.js p5_gear.js p5b_mount.js p5c_rare.js p5d_quest.js p5e_shield.js p5f_build.js p5g_party.js p5h_command.js p5i_mastery.js p5j_pact.js p5k_fall.js p5l_nemesis.js p6_fx.js p6b_ambience.js p6c_canopy.js p6d_terrain.js p6e_beasts.js p6f_folk.js p6g_banner.js p8a_titlebg.js p8b_menu.js p8c_saga.js p8d_scroll.js p7_start.js > ../index.html && printf '</script>\n</body>\n</html>\n' >> ../index.html && echo "built index.html"
