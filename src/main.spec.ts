jest.mock('@angular/platform-browser', () => {
  const actual = jest.requireActual('@angular/platform-browser');

  return {
    ...actual,
    bootstrapApplication: jest.fn(),
  };
});

describe('Application entry point', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('bootstraps the App using the application configuration', () => {
    const { bootstrapApplication } = jest.requireMock(
      '@angular/platform-browser'
    ) as {
      bootstrapApplication: jest.Mock;
    };

    bootstrapApplication.mockResolvedValue(undefined);

    const { App } = require('./app/app') as typeof import('./app/app');
    const { appConfig } = require('./app/app.config') as typeof import('./app/app.config');

    require('./main');

    expect(bootstrapApplication).toHaveBeenCalledTimes(1);
    expect(bootstrapApplication).toHaveBeenCalledWith(App, appConfig);
  });

  it('logs an error when application bootstrap fails', async () => {
    const { bootstrapApplication } = jest.requireMock(
      '@angular/platform-browser'
    ) as {
      bootstrapApplication: jest.Mock;
    };

    const bootstrapError = new Error('Application bootstrap failed');
    bootstrapApplication.mockRejectedValue(bootstrapError);

    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    try {
      require('./main');

      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      expect(bootstrapApplication).toHaveBeenCalledTimes(1);
      expect(consoleError).toHaveBeenCalledWith(bootstrapError);
    } finally {
      consoleError.mockRestore();
    }
  });
});