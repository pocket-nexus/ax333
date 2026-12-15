/* Minimal PSP entry for the LVGL bench (static ELF). The PSP SDK's crt0 and
 * newlib are built for the EABI calling convention; everything here is built
 * by Clang for O32, so the SDK's C runtime is not linked. Kernel calls go
 * through the SDK's syscall stubs (all calls used take <= 4 arguments, which
 * pass identically in both conventions). */

#include <pspkernel.h>

extern int main(int argc, char ** argv);

void _start(SceSize args, void * argp) __attribute__((used));
void _start(SceSize args, void * argp)
{
    (void)args;
    (void)argp;
    main(0, 0);
    sceKernelExitGame();
    for(;;) {
    }
}

int module_start(SceSize args, void * argp) __attribute__((used));
int module_start(SceSize args, void * argp)
{
    _start(args, argp);
    return 0;
}
