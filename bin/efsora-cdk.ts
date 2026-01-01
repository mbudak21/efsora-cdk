#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import * as assert from 'assert'; // Built-in Node.js assertion module
import { NetworkingStack } from '../lib/networking-stack';
import { DataStack } from '../lib/data-stack';
import { WorkerStack } from '../lib/worker-stack';
import { BackendStack } from '../lib/backend-stack';
import { FrontendStack } from '../lib/frontend-stack';


const app = new cdk.App();

const Env = {
 account: '426529466317',
 region: 'eu-central-1'
}

const expectedFrontendUrl = `http://efsora-web-frontend.s3-website.${Env.region}.amazonaws.com`

// 0. The Network
const network = new NetworkingStack(app, 'NetworkingStack', {env: Env});

// 1. DB and Queue
const data = new DataStack(app, 'DataStack', {
 vpc: network.vpc,
 env: Env
})

// 2. The Python Worker
const worker = new WorkerStack(app, 'WorkerStack', {
 vpc: network.vpc,
 database: data.database,
 queue: data.queue,
 env: Env
})


// 3. Springboot Backend API
const backend = new BackendStack(app, 'BackendStack', {
 vpc: network.vpc,
 database: data.database,
 queue: data.queue,
 frontendUrl: expectedFrontendUrl,
 env: Env
})

// 4. Frontend
const frontend = new FrontendStack(app, 'FrontendStack', {
 apiUrl: 'cdk-test-url',
 env: Env
})

