#include <string.h>
#include <emscripten/emscripten.h>
#include "swephexp.h"

EMSCRIPTEN_KEEPALIVE
void jyotish_swe_version(char *out_buf) {
    swe_version(out_buf);
}

EMSCRIPTEN_KEEPALIVE
void jyotish_swe_set_ephe_path(const char *path) {
    swe_set_ephe_path((char *)path);
}

EMSCRIPTEN_KEEPALIVE
void jyotish_swe_set_sid_mode(int sid_mode, double t0, double ayan_t0) {
    swe_set_sid_mode(sid_mode, t0, ayan_t0);
}

EMSCRIPTEN_KEEPALIVE
void jyotish_swe_set_topo(double geolon, double geolat, double geoalt) {
    swe_set_topo(geolon, geolat, geoalt);
}

EMSCRIPTEN_KEEPALIVE
double jyotish_swe_julday(int year, int month, int day, double hour, int gregflag) {
    return swe_julday(year, month, day, hour, gregflag);
}

EMSCRIPTEN_KEEPALIVE
double jyotish_swe_get_ayanamsa_ut(double tjd_ut) {
    return swe_get_ayanamsa_ut(tjd_ut);
}

EMSCRIPTEN_KEEPALIVE
int jyotish_swe_calc_ut(double tjd_ut, int ipl, int iflag, double *xx_out, char *serr_out) {
    serr_out[0] = '\0';
    return swe_calc_ut(tjd_ut, ipl, iflag, xx_out, serr_out);
}

EMSCRIPTEN_KEEPALIVE
int jyotish_swe_houses_ex(
    double tjd_ut,
    int iflag,
    double geolat,
    double geolon,
    int hsys,
    double *cusps_out,
    double *ascmc_out
) {
    return swe_houses_ex(tjd_ut, iflag, geolat, geolon, hsys, cusps_out, ascmc_out);
}

EMSCRIPTEN_KEEPALIVE
int jyotish_swe_rise_trans(
    double tjd_ut,
    int ipl,
    int epheflag,
    int rsmi,
    double geolon,
    double geolat,
    double geoalt,
    double atpress,
    double attemp,
    double *tret_out,
    char *serr_out
) {
    double geopos[3] = { geolon, geolat, geoalt };
    serr_out[0] = '\0';
    *tret_out = 0.0;
    return swe_rise_trans(
        tjd_ut,
        ipl,
        NULL,
        epheflag,
        rsmi,
        geopos,
        atpress,
        attemp,
        tret_out,
        serr_out
    );
}

EMSCRIPTEN_KEEPALIVE
void jyotish_swe_azalt(
    double tjd_ut,
    int calc_flag,
    double geolon,
    double geolat,
    double geoalt,
    double atpress,
    double attemp,
    double lon,
    double lat,
    double dist,
    double *xaz_out
) {
    double geopos[3] = { geolon, geolat, geoalt };
    double xin[3] = { lon, lat, dist };
    swe_azalt(tjd_ut, calc_flag, geopos, atpress, attemp, xin, xaz_out);
}

EMSCRIPTEN_KEEPALIVE
void jyotish_swe_close(void) {
    swe_close();
}
