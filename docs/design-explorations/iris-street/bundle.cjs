require('esbuild').build({
  entryPoints:[__dirname+'/feed.ts'],bundle:true,globalName:'IrisFeed',minify:true,
  plugins:[{name:'local-scoring',setup(build){
    // Only computeMatchScore is used. Exclude authenticated enrichment and Supabase.
    build.onResolve({filter:/^\.\/gpt-ranking$/},args=>({path:args.path,external:true,sideEffects:false}))
  }}]
}).catch(()=>process.exit(1))
