/** What has been drawn has only been ordered: the card may be seconds behind, and what is on the screen meanwhile stands
 *  still. This waits until the card has caught up, and lets the page go on in the meantime. False when it gave up. */
export function settled(gl: WebGL2RenderingContext, most = 6000): Promise<boolean> {
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) return Promise.resolve(false); // the phone has taken the card away
  gl.flush();
  const from = performance.now();
  return new Promise((done) => {
    const look = (): void => {
      const late = gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED;
      if (late && performance.now() - from < most) {
        setTimeout(look, 4);
        return;
      }
      gl.deleteSync(sync);
      done(!late);
    };
    look();
  });
}
