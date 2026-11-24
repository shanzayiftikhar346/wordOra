// Lets Node's test runner load the app's source files, which import each other
// without ".js" (Vite allows that, plain Node does not). Used only by `npm test`.
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' && /^\.{1,2}\//.test(specifier)) {
      return nextResolve(specifier + '.js', context);
    }
    throw error;
  }
}
