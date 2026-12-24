/**
 * React registers `onWheel` as a passive listener, where preventDefault() only
 * logs an error, so the zoom canvas binds the native event itself.
 */
export function bindWheelZoom(element: HTMLElement, onStep: (delta: number) => void): () => void {
  const handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    onStep(event.deltaY < 0 ? 0.1 : -0.1);
  };
  element.addEventListener('wheel', handleWheel, { passive: false });
  return () => element.removeEventListener('wheel', handleWheel);
}
