/* Sony PSP 333MHz bench host for the AX333 C + LVGL track.
 *
 * Mirrors the PocketJS PSP bench EBOOT measurement (lib/psp-gate.ts):
 *   - CPU at 333 MHz, 480x272 viewport, deterministic 60 Hz virtual clock
 *   - the same interactive button tape inside a 60-frame capture window
 *     (frames 10..69): 12:DOWN 17:DOWN 22:DOWN 27:UP 32:UP 37:RIGHT 42:RTRIGGER
 *     47:LTRIGGER 52:DOWN 57:UP (each mask held until the next entry)
 *   - per-frame work = input + app frame hooks + LVGL timers/animations/layout/
 *     software rendering + framebuffer copy to VRAM (vsync wait excluded)
 *   - memory = LVGL heap high-water mark + the app's static data
 * Prints one JSON line prefixed with "AX333_LVGL_BENCH " to stdout and also
 * writes it to ms0:/AX333-lvgl-bench.jsonl. */

#include <pspctrl.h>
#include <pspdisplay.h>
#include <pspkernel.h>
#include <psppower.h>
#include <psputils.h>
#include <stdio.h>
#include <string.h>

#include "pk_internal.h"

PSP_MODULE_INFO("AX333LVGL", 0, 1, 0);
PSP_MAIN_THREAD_ATTR(THREAD_ATTR_USER | THREAD_ATTR_VFPU);
PSP_HEAP_SIZE_KB(-1024);

#define SCR_W 480
#define SCR_H 272
#define VRAM_STRIDE 512
#define CAP_START 10
#define CAP_N 60
#define TOTAL_FRAMES (CAP_START + CAP_N)

/* Optional extra guest memory hook (e.g. touched WASM pages for hd-lang / MoonBit).
 * Weak default returns 0 so pure C + LVGL builds are completely unaffected. */
uint32_t __attribute__((weak)) pk_wasm_extra_memory_bytes(void) { return 0; }

/* App static footprint, provided by the build (sum of the app objects'
 * .data + .bss sizes); 0 when unknown. */
#ifndef AX333_APP_STATIC_BYTES
#define AX333_APP_STATIC_BYTES 0
#endif

static const struct {
    int frame;
    uint32_t buttons;
} TAPE[] = {
    {12, 64}, {17, 64}, {22, 64}, {27, 16}, {32, 16}, {37, 32}, {42, 512}, {47, 256}, {52, 64}, {57, 16},
};

static uint16_t fb[SCR_W * SCR_H] __attribute__((aligned(64)));
static uint16_t * vram;

static uint32_t now_us(void)
{
    return sceKernelGetSystemTimeLow();
}

static void flush_cb(lv_display_t * d, const lv_area_t * a, uint8_t * px_map)
{
    LV_UNUSED(px_map);
    for(int32_t y = a->y1; y <= a->y2; y++) {
        memcpy(&vram[y * VRAM_STRIDE + a->x1], &fb[y * SCR_W + a->x1], (size_t)(a->x2 - a->x1 + 1) * 2u);
    }
    lv_display_flush_ready(d);
}

static uint32_t tick_cb(void)
{
    return pk__tick_ms();
}

/* Same semantics as the PocketJS PSP runtime's capture_input_mask(): the mask
 * of the latest tape entry at or before this frame stays held until the next
 * entry (frames before the first entry read the idle pad, 0 here). */
static uint32_t tape_buttons(int frame)
{
    uint32_t mask = 0;
    for(size_t i = 0; i < sizeof(TAPE) / sizeof(TAPE[0]); i++) {
        if(TAPE[i].frame <= frame) mask = TAPE[i].buttons;
    }
    return mask;
}

int main(int argc, char ** argv)
{
    (void)argc;
    (void)argv;
    uint32_t t_boot = now_us();
    scePowerSetClockFrequency(333, 333, 166);

    vram = (uint16_t *)(0x40000000u | 0x04000000u); /* uncached VRAM */
    memset(vram, 0, VRAM_STRIDE * SCR_H * 2);
    sceDisplaySetMode(0, SCR_W, SCR_H);
    sceDisplaySetFrameBuf((void *)0x04000000u, VRAM_STRIDE, PSP_DISPLAY_PIXEL_FORMAT_565,
                          PSP_DISPLAY_SETBUF_NEXTFRAME);

    pk__set_viewport(SCR_W, SCR_H);
    lv_init();
    lv_tick_set_cb(tick_cb);
    lv_display_t * disp = lv_display_create(SCR_W, SCR_H);
    lv_display_set_color_format(disp, LV_COLOR_FORMAT_RGB565);
    lv_display_set_buffers(disp, fb, NULL, sizeof(fb), LV_DISPLAY_RENDER_MODE_DIRECT);
    lv_display_set_flush_cb(disp, flush_cb);
    pk__create_pointer();

    uint32_t t_eval = now_us();
    app_main();
    uint32_t eval_us = now_us() - t_eval;
    uint32_t boot_to_eval_begin_us = t_eval - t_boot;

    uint64_t sum_work = 0;
    uint32_t max_work = 0;
    uint64_t sum_interval = 0;
    uint32_t max_interval = 0;
    uint32_t last_frame_start = 0;
    uint32_t boot_to_frame0_us = 0;

    for(int frame = 0; frame < TOTAL_FRAMES; frame++) {
        uint32_t start = now_us();
        if(frame == 0) boot_to_frame0_us = start - t_boot;
        pk__set_input(tape_buttons(frame), 0, NULL);
        pk__run_frame();
        uint32_t work = now_us() - start;
        if(frame >= CAP_START) {
            sum_work += work;
            if(work > max_work) max_work = work;
            uint32_t interval = start - last_frame_start;
            sum_interval += interval;
            if(interval > max_interval) max_interval = interval;
        }
        last_frame_start = start;
        sceDisplayWaitVblankStart();
    }

    lv_mem_monitor_t mon;
    lv_mem_monitor(&mon);
    uint32_t heap_peak = (uint32_t)mon.max_used;
    uint32_t arena = heap_peak + (uint32_t)AX333_APP_STATIC_BYTES + pk_wasm_extra_memory_bytes();

    char line[768];
    snprintf(line, sizeof line,
             "{\"app\":\"lvgl\",\"sim_hz\":60,\"frames\":%d,\"window_start\":%d,\"window_n\":%d,"
             "\"eval_us\":%lu,\"boot_to_eval_begin_us\":%lu,\"boot_to_frame0_us\":%lu,"
             "\"avg_frame_interval_us\":%lu,\"max_frame_interval_us\":%lu,"
             "\"avg_work_us\":%lu,\"max_work_us\":%lu,"
             "\"lvgl_heap_peak_bytes\":%lu,\"app_static_bytes\":%lu,"
             "\"arena_capacity_bytes\":%lu,\"arena_bump_bytes\":%lu}",
             TOTAL_FRAMES, CAP_START, CAP_N, (unsigned long)eval_us, (unsigned long)boot_to_eval_begin_us,
             (unsigned long)boot_to_frame0_us, (unsigned long)(sum_interval / CAP_N), (unsigned long)max_interval,
             (unsigned long)(sum_work / CAP_N), (unsigned long)max_work, (unsigned long)heap_peak,
             (unsigned long)AX333_APP_STATIC_BYTES, (unsigned long)LV_MEM_SIZE, (unsigned long)arena);
    printf("AX333_LVGL_BENCH %s\n", line);
    FILE * f = fopen("ms0:/AX333-lvgl-bench.jsonl", "w");
    if(f) {
        fprintf(f, "%s\n", line);
        fclose(f);
    }
    sceKernelExitGame();
    return 0;
}
