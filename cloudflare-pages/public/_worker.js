export default {
  fetch(request, env) {
    return env.BILLIYOND.fetch(request);
  }
};
