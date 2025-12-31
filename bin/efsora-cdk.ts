#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { EfsoraCdkStack } from '../lib/efsora-cdk-stack';
import { FrontendStack } from '../lib/frontend-stack';
import { NetworkingStack } from '../lib/networking-stack';
import { DataStack } from '../lib/data-stack';
import { WorkerStack } from '../lib/worker-stack';

const app = new cdk.App();

new FrontendStack(app, 'FrontendStack', {
 env: {
  account: '426529466317',
  region: 'eu-central-1'
 }
})

const network = new NetworkingStack(app, 'NetworkingStack');

const data = new DataStack(app, 'DataStack', {
 vpc: network.vpc
})

new WorkerStack(app, 'WorkerStack', {
 vpc: network.vpc,
 database: data.database,
 queue: data.queue
})
