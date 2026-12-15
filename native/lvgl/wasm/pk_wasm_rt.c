/* Minimal portable wasm2c runtime for AX333 host simulator and bare-metal
 * Sony PSP 333MHz (compiled with -DWASM_RT_USE_MMAP=0).
 *
 * On PSP, linear memories are carved from a static 14 MB BSS arena (avoiding
 * POSIX mmap/sigaction and 5-arg PSP syscalls), and pk_wasm_touched_bytes()
 * counts actual non-zero 4 KB pages committed by the guest so memory gating
 * reflects real RSS rather than empty initial shadow-stack reservations. */

#include "wasm-rt.h"
#include <setjmp.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

WASM_RT_THREAD_LOCAL uint32_t wasm_rt_call_stack_depth = 0;

#ifndef __PSP__
jmp_buf pk_wasm_trap_env;
int pk_wasm_trap_armed = 0;
int pk_wasm_trapped = 0;
#endif

#define MAX_TRACKED_MEMS 8
static wasm_rt_memory_t * tracked_mems[MAX_TRACKED_MEMS];

#ifdef __PSP__
/* 10.25 MB static arena in PSP user RAM: slot 0 gets up to 10 MB (guest heap),
 * slot 1 gets up to 256 KB (exchange buffer). */
static uint8_t psp_mem_slot0[10u * 1024u * 1024u] __attribute__((aligned(64)));
static uint8_t psp_mem_slot1[256u * 1024u] __attribute__((aligned(64)));
static int psp_slot_used[2];
#endif

static void track_mem(wasm_rt_memory_t * m)
{
    for(int i = 0; i < MAX_TRACKED_MEMS; i++) {
        if(!tracked_mems[i] || tracked_mems[i] == m) {
            tracked_mems[i] = m;
            return;
        }
    }
}

static void untrack_mem(wasm_rt_memory_t * m)
{
    for(int i = 0; i < MAX_TRACKED_MEMS; i++) {
        if(tracked_mems[i] == m) {
            tracked_mems[i] = NULL;
            return;
        }
    }
}

bool wasm_rt_is_initialized(void) { return true; }

void wasm_rt_init(void)
{
    wasm_rt_call_stack_depth = 0;
#ifndef __PSP__
    pk_wasm_trap_armed = 0;
    pk_wasm_trapped = 0;
#endif
}
void wasm_rt_free(void) {}

const char * wasm_rt_strerror(wasm_rt_trap_t trap)
{
    switch(trap) {
        case WASM_RT_TRAP_NONE: return "none";
        case WASM_RT_TRAP_OOB: return "out of bounds memory access";
        case WASM_RT_TRAP_INT_OVERFLOW: return "integer overflow";
        case WASM_RT_TRAP_DIV_BY_ZERO: return "integer divide by zero";
        case WASM_RT_TRAP_INVALID_CONVERSION: return "invalid conversion to integer";
        case WASM_RT_TRAP_UNREACHABLE: return "unreachable executed";
        case WASM_RT_TRAP_CALL_INDIRECT: return "indirect call type mismatch";
        case WASM_RT_TRAP_EXHAUSTION: return "call stack exhausted";
        default: return "wasm trap";
    }
}

WASM_RT_NO_RETURN void wasm_rt_trap(wasm_rt_trap_t code)
{
#ifndef __PSP__
    fprintf(stderr, "AX333_WASM_TRAP %d (%s)\n", (int)code, wasm_rt_strerror(code));
    pk_wasm_trapped = 1;
    if(pk_wasm_trap_armed) {
        pk_wasm_trap_armed = 0;
        longjmp(pk_wasm_trap_env, (int)code + 1);
    }
#endif
    printf("AX333_WASM_TRAP %d (%s)\n", (int)code, wasm_rt_strerror(code));
    exit(1);
}

void wasm_rt_allocate_memory(wasm_rt_memory_t * mem, uint64_t initial_pages, uint64_t max_pages, bool is64,
                             uint32_t page_size)
{
    memset(mem, 0, sizeof *mem);
    if(page_size == 0) page_size = 65536u;
    mem->page_size = page_size;
    mem->pages = initial_pages;
    mem->max_pages = max_pages;
    mem->is64 = is64;
    uint64_t bytes = initial_pages * (uint64_t)page_size;
    mem->size = bytes;

#ifdef __PSP__
    if(bytes <= sizeof(psp_mem_slot0) && !psp_slot_used[0] && (initial_pages > 1 || psp_slot_used[1])) {
        psp_slot_used[0] = 1;
        mem->data = psp_mem_slot0;
        mem->data_end = psp_mem_slot0 + sizeof(psp_mem_slot0);
        memset(mem->data, 0, (size_t)bytes);
        track_mem(mem);
        return;
    }
    if(bytes <= sizeof(psp_mem_slot1) && !psp_slot_used[1]) {
        psp_slot_used[1] = 1;
        mem->data = psp_mem_slot1;
        mem->data_end = psp_mem_slot1 + sizeof(psp_mem_slot1);
        memset(mem->data, 0, (size_t)bytes);
        track_mem(mem);
        return;
    }
    if(bytes <= sizeof(psp_mem_slot0) && !psp_slot_used[0]) {
        psp_slot_used[0] = 1;
        mem->data = psp_mem_slot0;
        mem->data_end = psp_mem_slot0 + sizeof(psp_mem_slot0);
        memset(mem->data, 0, (size_t)bytes);
        track_mem(mem);
        return;
    }
    wasm_rt_trap(WASM_RT_TRAP_OOB);
#else
    uint64_t cap = bytes > 16u * 1024u * 1024u ? bytes : 16u * 1024u * 1024u;
    mem->data = (uint8_t *)calloc(1, (size_t)cap);
    if(!mem->data) wasm_rt_trap(WASM_RT_TRAP_OOB);
    mem->data_end = mem->data + cap;
    track_mem(mem);
#endif
}

uint64_t wasm_rt_grow_memory(wasm_rt_memory_t * mem, uint64_t delta)
{
    uint64_t old_pages = mem->pages;
    uint64_t new_pages = old_pages + delta;
    if(new_pages < old_pages || (mem->max_pages && new_pages > mem->max_pages)) return (uint64_t)-1;
    uint64_t new_bytes = new_pages * (uint64_t)mem->page_size;
    uint64_t cap = (uint64_t)(mem->data_end - mem->data);
    if(new_bytes > cap) {
#ifdef __PSP__
        return (uint64_t)-1;
#else
        uint64_t new_cap = cap * 2;
        while(new_cap < new_bytes) new_cap *= 2;
        uint8_t * nd = (uint8_t *)realloc(mem->data, (size_t)new_cap);
        if(!nd) return (uint64_t)-1;
        memset(nd + cap, 0, (size_t)(new_cap - cap));
        mem->data = nd;
        mem->data_end = nd + new_cap;
#endif
    }
    if(new_bytes > mem->size) {
        memset(mem->data + mem->size, 0, (size_t)(new_bytes - mem->size));
    }
    mem->pages = new_pages;
    mem->size = new_bytes;
    return old_pages;
}

void wasm_rt_free_memory(wasm_rt_memory_t * mem)
{
    untrack_mem(mem);
#ifdef __PSP__
    if(mem->data == psp_mem_slot0) psp_slot_used[0] = 0;
    else if(mem->data == psp_mem_slot1) psp_slot_used[1] = 0;
#else
    free(mem->data);
#endif
    memset(mem, 0, sizeof *mem);
}

void wasm_rt_allocate_funcref_table(wasm_rt_funcref_table_t * table, uint32_t elements, uint32_t max_elements)
{
    table->size = elements;
    table->max_size = max_elements;
    table->data = elements ? (wasm_rt_funcref_t *)calloc(elements, sizeof(wasm_rt_funcref_t)) : NULL;
}

void wasm_rt_free_funcref_table(wasm_rt_funcref_table_t * table)
{
    free(table->data);
    memset(table, 0, sizeof *table);
}

uint32_t wasm_rt_grow_funcref_table(wasm_rt_funcref_table_t * table, uint32_t delta, wasm_rt_funcref_t init)
{
    uint32_t old = table->size;
    uint32_t ns = old + delta;
    if(ns < old || (table->max_size && ns > table->max_size)) return UINT32_MAX;
    wasm_rt_funcref_t * nd = (wasm_rt_funcref_t *)realloc(table->data, (size_t)ns * sizeof(wasm_rt_funcref_t));
    if(!nd) return UINT32_MAX;
    for(uint32_t i = old; i < ns; i++) nd[i] = init;
    table->data = nd;
    table->size = ns;
    return old;
}

void wasm_rt_allocate_externref_table(wasm_rt_externref_table_t * table, uint32_t elements, uint32_t max_elements)
{
    table->size = elements;
    table->max_size = max_elements;
    table->data = elements ? (wasm_rt_externref_t *)calloc(elements, sizeof(wasm_rt_externref_t)) : NULL;
}

void wasm_rt_free_externref_table(wasm_rt_externref_table_t * table)
{
    free(table->data);
    memset(table, 0, sizeof *table);
}

uint32_t wasm_rt_grow_externref_table(wasm_rt_externref_table_t * table, uint32_t delta, wasm_rt_externref_t init)
{
    uint32_t old = table->size;
    uint32_t ns = old + delta;
    if(ns < old || (table->max_size && ns > table->max_size)) return UINT32_MAX;
    wasm_rt_externref_t * nd = (wasm_rt_externref_t *)realloc(table->data, (size_t)ns * sizeof(wasm_rt_externref_t));
    if(!nd) return UINT32_MAX;
    for(uint32_t i = old; i < ns; i++) nd[i] = init;
    table->data = nd;
    table->size = ns;
    return old;
}

/** Counts committed (non-zero) 4 KB pages across all live WASM linear memories. */
uint32_t pk_wasm_touched_bytes(void)
{
    uint32_t total = 0;
    for(int m = 0; m < MAX_TRACKED_MEMS; m++) {
        wasm_rt_memory_t * mem = tracked_mems[m];
        if(!mem || !mem->data) continue;
        size_t sz = (size_t)mem->size;
        for(size_t off = 0; off < sz; off += 4096u) {
            size_t end = off + 4096u;
            if(end > sz) end = sz;
            const uint32_t * p = (const uint32_t *)(mem->data + off);
            size_t words = (end - off) / 4u;
            for(size_t w = 0; w < words; w++) {
                if(p[w] != 0) {
                    total += (uint32_t)(end - off);
                    break;
                }
            }
        }
    }
    return total;
}

uint32_t pk_wasm_extra_memory_bytes(void)
{
    return pk_wasm_touched_bytes();
}
