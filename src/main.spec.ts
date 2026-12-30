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

  it('bootstraps the App using the application configuration', async () => {
    const { bootstrapApplication } = jest.requireMock('@angular/platform-browser') as {
      bootstrapApplication: jest.Mock;
    };

    bootstrapApplication.mockResolvedValue(undefined);

    await jest.isolateModulesAsync(async () => {
      const { App } = await import('./app/app');
      const { appConfig } = await import('./app/app.config');

      await import('./main');

      expect(bootstrapApplication).toHaveBeenCalledTimes(1);
      expect(bootstrapApplication).toHaveBeenCalledWith(App, appConfig);
    });
  });

  it('logs an error when application bootstrap fails', async () => {
    const { bootstrapApplication } = jest.requireMock('@angular/platform-browser') as {
      bootstrapApplication: jest.Mock;
    };

    const bootstrapError = new Error('Application bootstrap failed');
    bootstrapApplication.mockRejectedValue(bootstrapError);

    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      await jest.isolateModulesAsync(async () => {
        await import('./main');
      });

      await new Promise<void>((resolve) => setTimeout(resolve, 0));

      expect(bootstrapApplication).toHaveBeenCalledTimes(1);
      expect(consoleError).toHaveBeenCalledWith(bootstrapError);
    } finally {
      consoleError.mockRestore();
    }
  });
});
