REVOKE ALL ON FUNCTION public.set_nvidia_api_key(text) FROM anon, public;
REVOKE ALL ON FUNCTION public.has_nvidia_api_key() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.set_nvidia_api_key(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_nvidia_api_key() TO authenticated;