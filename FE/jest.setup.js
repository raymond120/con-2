// Silence console output during tests; individual tests opt back in by spying.
jest.spyOn(global.console, "debug").mockImplementation(() => {});
jest.spyOn(global.console, "info").mockImplementation(() => {});
