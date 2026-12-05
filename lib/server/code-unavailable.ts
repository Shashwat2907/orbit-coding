/** Only a confirmed absent object is recoverable during export. Outages must fail. */
export class MissingCodeError extends Error {
  constructor() {
    super('Saved code is unavailable. Please retry before exporting or editing it.');
    this.name = 'MissingCodeError';
  }
}
