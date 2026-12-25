const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// para que encuentre los paquetes del monorepo
config.watchFolders = [
  ...(config.watchFolders ?? []),
  workspaceRoot,
];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

config.resolver.extraNodeModules = {
  '@gestion-pas/types': path.resolve(workspaceRoot, 'packages/types/dist'),
};

// react-query rompia en el celular porque tomaba el .ts, con esto usa el compilado
config.resolver.sourceExts = [
  'cjs',
  ...(config.resolver.sourceExts ?? ['js', 'jsx', 'ts', 'tsx', 'json']),
];

const _resolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (
    moduleName === '@tanstack/react-query' ||
    moduleName === '@tanstack/query-core'
  ) {
    return context.resolveRequest(
      {
        ...context,
        mainFields: ['browser', 'main'],
      },
      moduleName,
      platform,
    );
  }

  if (_resolveRequest) {
    return _resolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
