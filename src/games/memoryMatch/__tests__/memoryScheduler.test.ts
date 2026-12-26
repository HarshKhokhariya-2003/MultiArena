import { MemoryScheduler } from '../MemoryScheduler';

describe('MemoryScheduler', () => {
  it('fires tasks in due order and only while time advances', () => {
    const s = new MemoryScheduler(); const log: string[] = [];
    s.after(300, () => log.push('b')); s.after(100, () => log.push('a'));
    s.advance(0); s.advance(-10); expect(log).toEqual([]);
    s.advance(150); expect(log).toEqual(['a']);
    s.advance(200); expect(log).toEqual(['a', 'b']);
    expect(s.pending).toBe(0);
  });
  it('tasks may chain and cancel', () => {
    const s = new MemoryScheduler(); const log: number[] = [];
    s.after(10, () => { log.push(1); s.after(0, () => log.push(2)); });
    const id = s.after(20, () => log.push(3)); s.cancel(id);
    s.advance(50); expect(log).toEqual([1, 2]);
  });
  it('a new session makes stale callbacks impossible', () => {
    const s = new MemoryScheduler(); const fn = jest.fn();
    s.after(10, fn); s.reset(); s.advance(100); expect(fn).not.toHaveBeenCalled();
    s.after(10, fn); s.advance(10); expect(fn).toHaveBeenCalledTimes(1);
  });
  it('a stale task that survives in the queue is skipped', () => {
    const s = new MemoryScheduler(); const fn = jest.fn();
    s.after(10, fn); s.session++; s.advance(50); expect(fn).not.toHaveBeenCalled();
  });
});
