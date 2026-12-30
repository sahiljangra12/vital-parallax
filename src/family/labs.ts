export const SITE = 'https://sahillab.com/';
export const HOME = `${SITE}sahil-labs/`;
export const LABS = [
  { id: 'asankh-orbit', name: 'AsankhOrbit', what: 'Global data' }, { id: 'proof-gravity', name: 'ProofGravity', what: 'Scientific verification' },
  { id: 'strata-dynamo', name: 'StrataDynamo', what: 'Earth and climate' }, { id: 'vital-parallax', name: 'VitalParallax', what: 'Population health' },
  { id: 'tensor-ignition', name: 'TensorIgnition', what: 'Artificial intelligence' }, { id: 'theorem-drive', name: 'TheoremDrive', what: 'Mathematics and statistics' },
  { id: 'bodh-foundry', name: 'BodhFoundry', what: 'Education' }, { id: 'naad-forge', name: 'NaadForge', what: 'Films and stories' },
];
export type Link = readonly [name: string, href: string, current?: boolean];
export type Group = readonly [title: string, links: readonly Link[]];
