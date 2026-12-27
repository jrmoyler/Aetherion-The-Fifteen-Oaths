/** An Oath named inside a sentence: "the Oath of Daybreak", "the Kiln Oath", "the Missing Court". */
export const theOath = (name) => `the ${String(name ?? '').replace(/^The /, '')}`;
