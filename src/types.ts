export interface Plug {
  id: string;
  name: string;
}

export interface PlugClient {
  listPlugs(): Promise<readonly Plug[]>;
  getPower(id: string): Promise<boolean>;
  setPower(id: string, on: boolean): Promise<void>;
}
