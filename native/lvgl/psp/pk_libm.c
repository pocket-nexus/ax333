/* O32 math subset for the PSP build of LVGL apps (see pk_libc.c for why the
 * SDK's EABI newlib is not linked). Accuracy targets UI use (layout, colors,
 * easing), not scientific computing. */

#include <stdint.h>

#define PK_PI 3.14159265358979323846
#define PK_LN2 0.69314718055994530942

double fabs(double x) { return x < 0 ? -x : x; }
float fabsf(float x) { return x < 0 ? -x : x; }

double trunc(double x)
{
    if(x >= 4503599627370496.0 || x <= -4503599627370496.0) return x;
    return (double)(long long)x;
}

double floor(double x)
{
    double t = trunc(x);
    return (t > x) ? t - 1.0 : t;
}

double ceil(double x)
{
    double t = trunc(x);
    return (t < x) ? t + 1.0 : t;
}

double round(double x) { return x < 0 ? -floor(-x + 0.5) : floor(x + 0.5); }
long lround(double x) { return (long)round(x); }
long lrint(double x) { return (long)round(x); }
double rint(double x) { return round(x); }
double nearbyint(double x) { return round(x); }
double copysign(double x, double y)
{
    double a = fabs(x);
    return y < 0 ? -a : a;
}

double fmod(double x, double y)
{
    if(y == 0) return 0;
    return x - trunc(x / y) * y;
}

double fmin(double a, double b) { return a < b ? a : b; }
double fmax(double a, double b) { return a > b ? a : b; }

float truncf(float x) { return (float)trunc(x); }
float floorf(float x) { return (float)floor(x); }
float ceilf(float x) { return (float)ceil(x); }
float roundf(float x) { return (float)round(x); }
long lroundf(float x) { return (long)round(x); }
float rintf(float x) { return (float)round(x); }
float nearbyintf(float x) { return (float)round(x); }
float copysignf(float x, float y)
{
    float a = fabsf(x);
    return y < 0 ? -a : a;
}
float fmodf(float x, float y) { return (float)fmod(x, y); }
float fminf(float a, float b) { return a < b ? a : b; }
float fmaxf(float a, float b) { return a > b ? a : b; }

float sqrtf(float x)
{
    if(x <= 0) return 0;
    return __builtin_sqrtf(x);
}

double sqrt(double x)
{
    if(x <= 0) return 0;
    double r = (double)sqrtf((float)x);
    r = 0.5 * (r + x / r);
    r = 0.5 * (r + x / r);
    return r;
}

double hypot(double a, double b) { return sqrt(a * a + b * b); }
float hypotf(float a, float b) { return sqrtf(a * a + b * b); }

double exp(double x)
{
    /* exp(x) = 2^k * exp(r), |r| <= ln2/2 */
    double kf = round(x / PK_LN2);
    int k = (int)kf;
    double r = x - kf * PK_LN2;
    double term = 1.0, sum = 1.0;
    for(int i = 1; i < 18; i++) {
        term *= r / i;
        sum += term;
    }
    while(k > 0) {
        sum *= 2.0;
        k--;
    }
    while(k < 0) {
        sum *= 0.5;
        k++;
    }
    return sum;
}

double log(double x)
{
    if(x <= 0) return -1e308;
    int k = 0;
    while(x > 2.0) {
        x *= 0.5;
        k++;
    }
    while(x < 1.0) {
        x *= 2.0;
        k--;
    }
    /* log(x) = 2 * atanh((x-1)/(x+1)) */
    double y = (x - 1.0) / (x + 1.0);
    double y2 = y * y, term = y, sum = 0;
    for(int i = 1; i < 40; i += 2) {
        sum += term / i;
        term *= y2;
    }
    return 2.0 * sum + k * PK_LN2;
}

double log10(double x) { return log(x) / 2.30258509299404568402; }
double log2(double x) { return log(x) / PK_LN2; }

double pow(double x, double y)
{
    if(y == 0) return 1.0;
    if(x == 0) return 0.0;
    double yi = trunc(y);
    if(yi == y && fabs(y) < 64) {
        double r = 1.0, b = x;
        long long n = (long long)fabs(y);
        while(n) {
            if(n & 1) r *= b;
            b *= b;
            n >>= 1;
        }
        return y < 0 ? 1.0 / r : r;
    }
    if(x < 0) return 0.0;
    return exp(y * log(x));
}

double sin(double x)
{
    x = fmod(x, 2 * PK_PI);
    if(x > PK_PI) x -= 2 * PK_PI;
    if(x < -PK_PI) x += 2 * PK_PI;
    double x2 = x * x, term = x, sum = x;
    for(int i = 1; i < 12; i++) {
        term *= -x2 / ((2 * i) * (2 * i + 1));
        sum += term;
    }
    return sum;
}

double cos(double x) { return sin(x + PK_PI / 2); }
double tan(double x) { return sin(x) / cos(x); }

double atan(double x)
{
    int inv = 0, neg = 0;
    if(x < 0) {
        x = -x;
        neg = 1;
    }
    if(x > 1) {
        x = 1 / x;
        inv = 1;
    }
    /* reduce: atan(x) = 2 atan(x / (1 + sqrt(1 + x^2))) */
    double y = x / (1 + sqrt(1 + x * x));
    double y2 = y * y, term = y, sum = 0;
    for(int i = 1; i < 40; i += 2) {
        sum += term / i;
        term *= -y2;
    }
    double r = 2 * sum;
    if(inv) r = PK_PI / 2 - r;
    return neg ? -r : r;
}

double atan2(double y, double x)
{
    if(x > 0) return atan(y / x);
    if(x < 0) return y >= 0 ? atan(y / x) + PK_PI : atan(y / x) - PK_PI;
    return y > 0 ? PK_PI / 2 : y < 0 ? -PK_PI / 2 : 0;
}

double asin(double x) { return atan2(x, sqrt(1 - x * x)); }
double acos(double x) { return atan2(sqrt(1 - x * x), x); }

float expf(float x) { return (float)exp(x); }
float logf(float x) { return (float)log(x); }
float log10f(float x) { return (float)log10(x); }
float log2f(float x) { return (float)log2(x); }
float powf(float x, float y) { return (float)pow(x, y); }
float sinf(float x) { return (float)sin(x); }
float cosf(float x) { return (float)cos(x); }
float tanf(float x) { return (float)tan(x); }
float atanf(float x) { return (float)atan(x); }
float atan2f(float y, float x) { return (float)atan2(y, x); }
float asinf(float x) { return (float)asin(x); }
float acosf(float x) { return (float)acos(x); }

/* Newlib <math.h> FP classification helpers (FP_NAN=0, FP_INFINITE=1,
 * FP_ZERO=2, FP_SUBNORMAL=3, FP_NORMAL=4). */
int __fpclassifyf(float x)
{
    union { float f; uint32_t u; } v = { x };
    uint32_t exp = (v.u >> 23) & 0xffu;
    uint32_t frac = v.u & 0x7fffffu;
    if(exp == 0xffu) return frac ? 0 : 1;
    if(exp == 0u) return frac ? 3 : 2;
    return 4;
}

int __fpclassifyd(double x)
{
    union { double d; uint64_t u; } v = { x };
    uint32_t exp = (uint32_t)((v.u >> 52) & 0x7ffu);
    uint64_t frac = v.u & 0xfffffffffffffull;
    if(exp == 0x7ffu) return frac ? 0 : 1;
    if(exp == 0u) return frac ? 3 : 2;
    return 4;
}

int __isnanf(float x) { return __fpclassifyf(x) == 0; }
int __isnand(double x) { return __fpclassifyd(x) == 0; }
int __isinff(float x) { return __fpclassifyf(x) == 1; }
int __isinfd(double x) { return __fpclassifyd(x) == 1; }

int __signbitf(float x)
{
    union { float f; uint32_t u; } v = { x };
    return (int)(v.u >> 31);
}

int __signbitd(double x)
{
    union { double d; uint64_t u; } v = { x };
    return (int)(v.u >> 63);
}
