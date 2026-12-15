/* O32 C library subset for the PSP build of LVGL apps.
 *
 * The PSP SDK's newlib is compiled for the EABI calling convention, which
 * differs from Clang's O32 for 5+ argument and variadic calls, so it cannot be
 * linked with Clang-built code. Declarations still come from the SDK's newlib
 * headers; these implementations are compiled by Clang (-ffreestanding
 * -fno-builtin). malloc() is served by LVGL's heap (lv_malloc), so the app's
 * dynamic memory counts toward the measured heap high-water mark. */

#include <stdarg.h>
#include <stddef.h>
#include <stdint.h>
#include <pspiofilemgr.h>
#include <pspkernel.h>
#include "lvgl.h"

/* ---- memory ---------------------------------------------------------- */

void * memcpy(void * dst, const void * src, size_t n)
{
    unsigned char * d = (unsigned char *)dst;
    const unsigned char * s = (const unsigned char *)src;
    if((((uintptr_t)d | (uintptr_t)s) & 3) == 0) {
        while(n >= 4) {
            *(uint32_t *)d = *(const uint32_t *)s;
            d += 4;
            s += 4;
            n -= 4;
        }
    }
    while(n--) *d++ = *s++;
    return dst;
}

void * memmove(void * dst, const void * src, size_t n)
{
    unsigned char * d = (unsigned char *)dst;
    const unsigned char * s = (const unsigned char *)src;
    if(d == s || n == 0) return dst;
    if(d < s || d >= s + n) return memcpy(dst, src, n);
    d += n;
    s += n;
    while(n--) *--d = *--s;
    return dst;
}

void * memset(void * dst, int c, size_t n)
{
    unsigned char * d = (unsigned char *)dst;
    unsigned char v = (unsigned char)c;
    if(((uintptr_t)d & 3) == 0) {
        uint32_t w = v * 0x01010101u;
        while(n >= 4) {
            *(uint32_t *)d = w;
            d += 4;
            n -= 4;
        }
    }
    while(n--) *d++ = v;
    return dst;
}

int memcmp(const void * a, const void * b, size_t n)
{
    const unsigned char * x = (const unsigned char *)a;
    const unsigned char * y = (const unsigned char *)b;
    for(size_t i = 0; i < n; i++) {
        if(x[i] != y[i]) return x[i] < y[i] ? -1 : 1;
    }
    return 0;
}

void * memchr(const void * s, int c, size_t n)
{
    const unsigned char * p = (const unsigned char *)s;
    for(size_t i = 0; i < n; i++) {
        if(p[i] == (unsigned char)c) return (void *)(p + i);
    }
    return NULL;
}

/* ---- strings --------------------------------------------------------- */

size_t strlen(const char * s)
{
    const char * p = s;
    while(*p) p++;
    return (size_t)(p - s);
}

size_t strnlen(const char * s, size_t max)
{
    size_t n = 0;
    while(n < max && s[n]) n++;
    return n;
}

int strcmp(const char * a, const char * b)
{
    while(*a && *a == *b) {
        a++;
        b++;
    }
    return (unsigned char)*a - (unsigned char)*b;
}

int strncmp(const char * a, const char * b, size_t n)
{
    for(size_t i = 0; i < n; i++) {
        if(a[i] != b[i] || !a[i]) return (unsigned char)a[i] - (unsigned char)b[i];
    }
    return 0;
}

static int lower(int c)
{
    return (c >= 'A' && c <= 'Z') ? c + 32 : c;
}

int strcasecmp(const char * a, const char * b)
{
    while(*a && lower((unsigned char)*a) == lower((unsigned char)*b)) {
        a++;
        b++;
    }
    return lower((unsigned char)*a) - lower((unsigned char)*b);
}

int strncasecmp(const char * a, const char * b, size_t n)
{
    for(size_t i = 0; i < n; i++) {
        int x = lower((unsigned char)a[i]);
        int y = lower((unsigned char)b[i]);
        if(x != y || !a[i]) return x - y;
    }
    return 0;
}

char * strcpy(char * d, const char * s)
{
    char * r = d;
    while((*d++ = *s++)) {
    }
    return r;
}

char * strncpy(char * d, const char * s, size_t n)
{
    size_t i = 0;
    for(; i < n && s[i]; i++) d[i] = s[i];
    for(; i < n; i++) d[i] = 0;
    return d;
}

char * strcat(char * d, const char * s)
{
    strcpy(d + strlen(d), s);
    return d;
}

char * strncat(char * d, const char * s, size_t n)
{
    char * p = d + strlen(d);
    size_t i = 0;
    for(; i < n && s[i]; i++) p[i] = s[i];
    p[i] = 0;
    return d;
}

size_t strlcpy(char * d, const char * s, size_t n)
{
    size_t len = strlen(s);
    if(n) {
        size_t c = len >= n ? n - 1 : len;
        memcpy(d, s, c);
        d[c] = 0;
    }
    return len;
}

size_t strlcat(char * d, const char * s, size_t n)
{
    size_t dl = strnlen(d, n);
    if(dl == n) return n + strlen(s);
    return dl + strlcpy(d + dl, s, n - dl);
}

char * strchr(const char * s, int c)
{
    for(;; s++) {
        if(*s == (char)c) return (char *)s;
        if(!*s) return NULL;
    }
}

char * strrchr(const char * s, int c)
{
    const char * r = NULL;
    for(;; s++) {
        if(*s == (char)c) r = s;
        if(!*s) return (char *)r;
    }
}

char * strstr(const char * h, const char * n)
{
    size_t nl = strlen(n);
    if(!nl) return (char *)h;
    for(; *h; h++) {
        if(*h == *n && strncmp(h, n, nl) == 0) return (char *)h;
    }
    return NULL;
}

size_t strspn(const char * s, const char * accept)
{
    size_t n = 0;
    while(s[n] && strchr(accept, s[n])) n++;
    return n;
}

size_t strcspn(const char * s, const char * reject)
{
    size_t n = 0;
    while(s[n] && !strchr(reject, s[n])) n++;
    return n;
}

char * strpbrk(const char * s, const char * accept)
{
    for(; *s; s++) {
        if(strchr(accept, *s)) return (char *)s;
    }
    return NULL;
}

char * strtok_r(char * s, const char * delim, char ** save)
{
    if(!s) s = *save;
    if(!s) return NULL;
    s += strspn(s, delim);
    if(!*s) {
        *save = NULL;
        return NULL;
    }
    char * end = s + strcspn(s, delim);
    if(*end) {
        *end = 0;
        *save = end + 1;
    }
    else {
        *save = NULL;
    }
    return s;
}

char * strtok(char * s, const char * delim)
{
    static char * save;
    return strtok_r(s, delim, &save);
}

/* ---- heap (LVGL's TLSF pool) ------------------------------------------ */

void * malloc(size_t n) { return lv_malloc(n); }
void free(void * p) { lv_free(p); }
void * realloc(void * p, size_t n) { return lv_realloc(p, n); }

void * calloc(size_t a, size_t b)
{
    size_t n = a * b;
    void * p = lv_malloc(n);
    if(p) memset(p, 0, n);
    return p;
}

char * strdup(const char * s)
{
    size_t n = strlen(s) + 1;
    char * p = (char *)malloc(n);
    if(p) memcpy(p, s, n);
    return p;
}

char * strndup(const char * s, size_t n)
{
    size_t l = strnlen(s, n);
    char * p = (char *)malloc(l + 1);
    if(p) {
        memcpy(p, s, l);
        p[l] = 0;
    }
    return p;
}

/* ---- stdlib ---------------------------------------------------------- */

void exit(int code)
{
    (void)code;
    sceKernelExitGame();
    for(;;) {
    }
}

void abort(void) { exit(1); }
void __assert_func(const char * file, int line, const char * func, const char * expr)
{
    (void)file;
    (void)line;
    (void)func;
    (void)expr;
    exit(1);
}
int atexit(void (*fn)(void)) { (void)fn; return 0; }
int abs(int x) { return x < 0 ? -x : x; }
long labs(long x) { return x < 0 ? -x : x; }
long long llabs(long long x) { return x < 0 ? -x : x; }

static int isspace_c(int c) { return c == ' ' || (c >= '\t' && c <= '\r'); }

unsigned long long pk__strtoull(const char * s, char ** end, int base, int * neg)
{
    while(isspace_c((unsigned char)*s)) s++;
    *neg = 0;
    if(*s == '-' || *s == '+') {
        *neg = *s == '-';
        s++;
    }
    if((base == 0 || base == 16) && s[0] == '0' && (s[1] == 'x' || s[1] == 'X')) {
        s += 2;
        base = 16;
    }
    else if(base == 0 && s[0] == '0') {
        base = 8;
    }
    else if(base == 0) {
        base = 10;
    }
    unsigned long long v = 0;
    const char * start = s;
    for(;; s++) {
        int c = (unsigned char)*s;
        int d = c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'z' ? c - 'a' + 10 : c >= 'A' && c <= 'Z' ? c - 'A' + 10 : 99;
        if(d >= base) break;
        v = v * (unsigned)base + (unsigned)d;
    }
    if(end) *end = (char *)(s == start ? start : s);
    return v;
}

long strtol(const char * s, char ** end, int base)
{
    int neg;
    unsigned long long v = pk__strtoull(s, end, base, &neg);
    return neg ? -(long)v : (long)v;
}

unsigned long strtoul(const char * s, char ** end, int base)
{
    int neg;
    unsigned long long v = pk__strtoull(s, end, base, &neg);
    return neg ? (unsigned long)(-(long)v) : (unsigned long)v;
}

long long strtoll(const char * s, char ** end, int base)
{
    int neg;
    unsigned long long v = pk__strtoull(s, end, base, &neg);
    return neg ? -(long long)v : (long long)v;
}

unsigned long long strtoull(const char * s, char ** end, int base)
{
    int neg;
    unsigned long long v = pk__strtoull(s, end, base, &neg);
    return neg ? (unsigned long long)(-(long long)v) : v;
}

int atoi(const char * s) { return (int)strtol(s, NULL, 10); }
long atol(const char * s) { return strtol(s, NULL, 10); }

double strtod(const char * s, char ** end)
{
    while(isspace_c((unsigned char)*s)) s++;
    int neg = 0;
    if(*s == '-' || *s == '+') {
        neg = *s == '-';
        s++;
    }
    double v = 0;
    while(*s >= '0' && *s <= '9') v = v * 10 + (*s++ - '0');
    if(*s == '.') {
        double f = 0.1;
        s++;
        while(*s >= '0' && *s <= '9') {
            v += (*s++ - '0') * f;
            f *= 0.1;
        }
    }
    if(end) *end = (char *)s;
    return neg ? -v : v;
}

double atof(const char * s) { return strtod(s, NULL); }
float strtof(const char * s, char ** end) { return (float)strtod(s, end); }

static unsigned long rand_state = 1;
int rand(void)
{
    rand_state = rand_state * 1103515245u + 12345u;
    return (int)((rand_state >> 16) & 0x7fff);
}
void srand(unsigned seed) { rand_state = seed; }

static void swap_bytes(unsigned char * a, unsigned char * b, size_t n)
{
    while(n--) {
        unsigned char t = *a;
        *a++ = *b;
        *b++ = t;
    }
}

void qsort(void * base, size_t n, size_t size, int (*cmp)(const void *, const void *))
{
    /* insertion sort: stable, small inputs */
    unsigned char * b = (unsigned char *)base;
    for(size_t i = 1; i < n; i++) {
        for(size_t j = i; j > 0 && cmp(b + (j - 1) * size, b + j * size) > 0; j--) {
            swap_bytes(b + (j - 1) * size, b + j * size, size);
        }
    }
}

void * bsearch(const void * key, const void * base, size_t n, size_t size, int (*cmp)(const void *, const void *))
{
    size_t lo = 0, hi = n;
    while(lo < hi) {
        size_t mid = (lo + hi) / 2;
        const void * p = (const unsigned char *)base + mid * size;
        int c = cmp(key, p);
        if(c == 0) return (void *)p;
        if(c < 0) hi = mid;
        else lo = mid + 1;
    }
    return NULL;
}

/* ---- ctype (newlib table layout: _ctype_[0] = EOF, _ctype_[1 + c]) ------ */

#define C_U 01
#define C_L 02
#define C_N 04
#define C_S 010
#define C_P 020
#define C_C 040
#define C_X 0100
#define C_B 0200

const char _ctype_[1 + 256] = {
    [1 + 0 ... 1 + 8] = C_C,
    [1 + '\t' ... 1 + '\r'] = C_C | C_S,
    [1 + 14 ... 1 + 31] = C_C,
    [1 + ' '] = C_S | C_B,
    [1 + '!' ... 1 + '/'] = C_P,
    [1 + '0' ... 1 + '9'] = C_N,
    [1 + ':' ... 1 + '@'] = C_P,
    [1 + 'A' ... 1 + 'F'] = C_U | C_X,
    [1 + 'G' ... 1 + 'Z'] = C_U,
    [1 + '[' ... 1 + '`'] = C_P,
    [1 + 'a' ... 1 + 'f'] = C_L | C_X,
    [1 + 'g' ... 1 + 'z'] = C_L,
    [1 + '{' ... 1 + '~'] = C_P,
    [1 + 127] = C_C,
};

int isalpha(int c) { return (_ctype_ + 1)[c & 0xff] & (C_U | C_L); }
int isupper(int c) { return ((_ctype_ + 1)[c & 0xff] & (C_U | C_L)) == C_U; }
int islower(int c) { return ((_ctype_ + 1)[c & 0xff] & (C_U | C_L)) == C_L; }
int isdigit(int c) { return c >= '0' && c <= '9'; }
int isxdigit(int c) { return (_ctype_ + 1)[c & 0xff] & (C_X | C_N); }
int isspace(int c) { return (_ctype_ + 1)[c & 0xff] & C_S; }
int ispunct(int c) { return (_ctype_ + 1)[c & 0xff] & C_P; }
int isalnum(int c) { return (_ctype_ + 1)[c & 0xff] & (C_U | C_L | C_N); }
int isprint(int c) { return (_ctype_ + 1)[c & 0xff] & (C_P | C_U | C_L | C_N | C_B); }
int isgraph(int c) { return (_ctype_ + 1)[c & 0xff] & (C_P | C_U | C_L | C_N); }
int iscntrl(int c) { return (_ctype_ + 1)[c & 0xff] & C_C; }
int toupper(int c) { return (c >= 'a' && c <= 'z') ? c - 32 : c; }
int tolower(int c) { return (c >= 'A' && c <= 'Z') ? c + 32 : c; }

/* ---- errno / reent / stdio ------------------------------------------- */

static int errno_value;
int * __errno(void) { return &errno_value; }

#include <stdio.h>
#include <sys/reent.h>

static struct _reent g_reent;
static FILE g_stdin;
static FILE g_stdout;
static FILE g_stderr;
static int g_reent_ready;

struct _reent * __getreent(void)
{
    if(!g_reent_ready) {
        g_reent._stdin = &g_stdin;
        g_reent._stdout = &g_stdout;
        g_reent._stderr = &g_stderr;
        g_reent_ready = 1;
    }
    return &g_reent;
}

struct _reent * _impure_ptr = &g_reent;

static void console_write(const char * s, size_t n)
{
    if(n) sceIoWrite(sceKernelStdout(), s, n);
}

int vsnprintf(char * buf, size_t n, const char * fmt, va_list ap)
{
    return lv_vsnprintf(buf, n, fmt, ap);
}

int snprintf(char * buf, size_t n, const char * fmt, ...)
{
    va_list ap;
    va_start(ap, fmt);
    int r = lv_vsnprintf(buf, n, fmt, ap);
    va_end(ap);
    return r;
}

int vsprintf(char * buf, const char * fmt, va_list ap)
{
    return lv_vsnprintf(buf, 1u << 20, fmt, ap);
}

int sprintf(char * buf, const char * fmt, ...)
{
    va_list ap;
    va_start(ap, fmt);
    int r = lv_vsnprintf(buf, 1u << 20, fmt, ap);
    va_end(ap);
    return r;
}

int vprintf(const char * fmt, va_list ap)
{
    char tmp[512];
    int r = lv_vsnprintf(tmp, sizeof tmp, fmt, ap);
    console_write(tmp, strnlen(tmp, sizeof tmp));
    return r;
}

int printf(const char * fmt, ...)
{
    va_list ap;
    va_start(ap, fmt);
    int r = vprintf(fmt, ap);
    va_end(ap);
    return r;
}

int vfprintf(FILE * f, const char * fmt, va_list ap)
{
    (void)f;
    return vprintf(fmt, ap);
}

int fprintf(FILE * f, const char * fmt, ...)
{
    (void)f;
    va_list ap;
    va_start(ap, fmt);
    int r = vprintf(fmt, ap);
    va_end(ap);
    return r;
}

int puts(const char * s)
{
    console_write(s, strlen(s));
    console_write("\n", 1);
    return 0;
}

int fputs(const char * s, FILE * f)
{
    (void)f;
    console_write(s, strlen(s));
    return 0;
}

int putchar(int c)
{
    char ch = (char)c;
    console_write(&ch, 1);
    return c;
}

int fputc(int c, FILE * f)
{
    (void)f;
    return putchar(c);
}

int putc(int c, FILE * f) { return fputc(c, f); }

size_t fwrite(const void * p, size_t size, size_t n, FILE * f)
{
    (void)f;
    console_write((const char *)p, size * n);
    return n;
}

int fflush(FILE * f)
{
    (void)f;
    return 0;
}

/* Files are not available to apps on the bench host. */
FILE * fopen(const char * path, const char * mode)
{
    (void)path;
    (void)mode;
    return NULL;
}

int fclose(FILE * f)
{
    (void)f;
    return 0;
}

/* ---- time (no wall clock on the deterministic host) ------------------- */

#include <time.h>
#include <sys/time.h>

time_t time(time_t * t)
{
    if(t) *t = 0;
    return 0;
}

clock_t clock(void) { return 0; }

int gettimeofday(struct timeval * tv, void * tz)
{
    (void)tz;
    if(tv) {
        tv->tv_sec = 0;
        tv->tv_usec = 0;
    }
    return 0;
}
