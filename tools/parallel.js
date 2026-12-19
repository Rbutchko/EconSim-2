// Runs worlds side by side, one process each, on all the computer's cores but one, at low priority so it stays usable.
// The same seed gives the same world in a process of its own, so the results are just what running them one by one gives.
//
// A tool that uses it starts with   if(serveWorker(work) ) return;   and then calls   inParallel(__filename, args)
// work(arg) does one job in a worker process and returns its result, which has to survive JSON (numbers, strings, lists, objects).

'use strict';
const {fork} = require('child_process');
const os = require('os');

// work(arg) for every arg, each in a process of its own. Resolves to the results in the order of args.
// onDone(count) is told each time one finishes, for showing progress
function inParallel(script, args, onDone=()=>{}) {
	const cores = Math.max(1, os.cpus().length - 1);
	return new Promise( (resolve, reject)=> {
		const results = new Array(args.length);
		let next = 0, done = 0;
		const startNext = ()=> {
			const i = next++;
			const child = fork(script, [], {env: Object.assign({}, process.env, {PARALLEL_ARG: JSON.stringify(args[i])})});
			try { os.setPriority(child.pid, os.constants.priority.PRIORITY_LOW); } catch(e) {} // not allowed everywhere: then at normal priority
			child.on('message', (result)=> { results[i] = result; });
			child.on('exit', (code)=> {
				if(code) return reject(new Error('worker ' + i + ' (' + JSON.stringify(args[i]) + ') exited with ' + code) );
				onDone(++done);
				if(next < args.length) startNext();
				else if(done == args.length) resolve(results);
			});
		};
		for(let k = 0; k < Math.min(cores, args.length); k++) startNext();
	});
}

// In a worker process: does its one job, sends back the result and returns true, so the tool does nothing else.
// Anywhere else it returns false
function serveWorker(work) {
	if(!process.env.PARALLEL_ARG) return false;
	process.send(work(JSON.parse(process.env.PARALLEL_ARG) ), ()=> process.exit(0) );
	return true;
}

module.exports = {inParallel, serveWorker};
