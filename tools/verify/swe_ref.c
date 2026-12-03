#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "swephexp.h"

/*
 * Native C reference oracle compiled directly against official Swiss Ephemeris sources.
 * Reads lines from stdin:
 *   year month day hour lat lon sid_mode rsmi_mod
 * Outputs one JSON line per input case with full IEEE-754 double precision.
 */
int main(int argc, char **argv) {
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <ephe_dir>\n", argv[0]);
        return 1;
    }

    swe_set_ephe_path(argv[1]);

    char line[512];
    int bodies[8] = {
        SE_SUN, SE_MOON, SE_MARS, SE_MERCURY,
        SE_JUPITER, SE_VENUS, SE_SATURN, SE_TRUE_NODE
    };

    while (fgets(line, sizeof(line), stdin)) {
        int year, month, day, sid_mode, rsmi_mod;
        double hour, lat, lon;
        if (sscanf(line, "%d %d %d %lf %lf %lf %d %d",
                   &year, &month, &day, &hour, &lat, &lon, &sid_mode, &rsmi_mod) != 8) {
            continue;
        }

        double jd_ut = swe_julday(year, month, day, hour, SE_GREG_CAL);
        swe_set_sid_mode(sid_mode, 0.0, 0.0);
        double ayanamsha = swe_get_ayanamsa_ut(jd_ut);

        double cusps[13], ascmc[10];
        swe_houses_ex(jd_ut, SEFLG_SIDEREAL, lat, lon, 'W', cusps, ascmc);

        printf("{\"jdUt\":%.12f,\"ayanamsha\":%.12f,\"ascendant\":%.12f,\"mc\":%.12f,\"planets\":[",
               jd_ut, ayanamsha, ascmc[0], ascmc[1]);

        for (int i = 0; i < 8; i++) {
            double xx[6];
            char serr[256];
            swe_calc_ut(jd_ut, bodies[i], SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_SIDEREAL, xx, serr);
            printf("%s[%.12f,%.12f,%.12f]", i == 0 ? "" : ",", xx[0], xx[1], xx[3]);
        }

        double local_mid = (double)((long long)(jd_ut + lon / 360.0 + 0.5)) - 0.5 - lon / 360.0;
        double geopos[3] = { lon, lat, 0.0 };
        double tret_rise = 0.0, tret_set = 0.0;
        char serr[256];
        int r_code = swe_rise_trans(local_mid, SE_SUN, NULL, SEFLG_SWIEPH,
                                    SE_CALC_RISE | rsmi_mod, geopos, 1013.25, 15.0, &tret_rise, serr);
        double set_start = (r_code == 0) ? tret_rise : local_mid;
        int s_code = swe_rise_trans(set_start, SE_SUN, NULL, SEFLG_SWIEPH,
                                    SE_CALC_SET | rsmi_mod, geopos, 1013.25, 15.0, &tret_set, serr);

        printf("],\"riseCode\":%d,\"sunrise\":%.12f,\"setCode\":%d,\"sunset\":%.12f}\n",
               r_code, tret_rise, s_code, tret_set);
    }

    swe_close();
    return 0;
}
