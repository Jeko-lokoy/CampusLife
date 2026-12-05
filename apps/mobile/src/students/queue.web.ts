export async function openRegistrationQueue(): Promise<never> {
  throw new Error('Browser registration is online only.');
}
