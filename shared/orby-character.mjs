// Original Orbit character: a porcelain field companion with a split shell,
// recessed face, hinged feelers and articulated hands. Shared state contract.
export const orbyStates = ['idle','attentive','listening','thinking','speaking','pointing','helping','uncertain','celebrating','resting','greeting'];
export function orbyPose(state) {
  return ({
    idle: {tilt:0, eye:1, arm:.12, mouth:.04, antenna:0},
    attentive: {tilt:-.06, eye:1.08, arm:.28, mouth:.05, antenna:.16},
    listening: {tilt:-.12, eye:1.12, arm:.4, mouth:.07, antenna:.3},
    thinking: {tilt:.16, eye:.68, arm:1.0, mouth:0, antenna:-.16},
    speaking: {tilt:-.05, eye:1, arm:.65, mouth:.1, antenna:.2},
    pointing: {tilt:-.18, eye:1.12, arm:1.1, mouth:.06, antenna:.24},
    helping: {tilt:-.04, eye:1, arm:.75, mouth:.1, antenna:.18},
    uncertain: {tilt:.22, eye:.78, arm:.48, mouth:-.08, antenna:-.28},
    celebrating: {tilt:0, eye:.52, arm:1.65, mouth:.16, antenna:.45},
    greeting: {tilt:-.1, eye:.9, arm:.3, mouth:.12, antenna:.3},
    resting: {tilt:.07, eye:.15, arm:0, mouth:0, antenna:-.3},
  })[state] || orbyPose('idle');
}
