/** Shared by polling and mutations; abort is an optimization, tickets are the guarantee. */
export class ResponseOrder {
  private generation = 0;
  private storeRevision = -1;
  private lists = new Map<string, number>();
  invalidate() {
    return ++this.generation;
  }
  current(ticket: number) {
    return ticket === this.generation;
  }
  accept(
    ticket: number,
    data: {
      revision: number;
      viewer: { listId?: string; listRevision: number };
    },
  ) {
    if (!this.current(ticket) || data.revision < this.storeRevision)
      return false;
    const key = data.viewer.listId ?? "";
    if (data.viewer.listRevision < (this.lists.get(key) ?? -1)) return false;
    this.storeRevision = data.revision;
    this.lists.set(key, data.viewer.listRevision);
    return true;
  }
}
