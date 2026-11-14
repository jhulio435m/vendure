import { bootstrapWorker } from '@vendure/core';
import { config } from './config';
bootstrapWorker(config).then(worker => worker.startJobQueue()).catch(error => { console.error(error); process.exit(1); });
