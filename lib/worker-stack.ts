import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as path from 'path';
import { Construct } from 'constructs';

interface WorkerStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  database: rds.DatabaseInstance;
  queue: sqs.IQueue;
}

export class WorkerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: WorkerStackProps) {
    super(scope, id, props);

    const repository = ecr.Repository.fromRepositoryName(this, 'WorkerRepo', 'efsora-worker');

    // 1. Create ECS Cluster
    const cluster = new ecs.Cluster(this, 'EfsoraWorkerCluster', {
      vpc: props.vpc,
    });

    // 2. Task Definition (matching your JSON requirements)
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'WorkerTaskDef', {
      cpu: 1024,
      memoryLimitMiB: 3072,
      runtimePlatform: {
        cpuArchitecture: ecs.CpuArchitecture.X86_64,
        operatingSystemFamily: ecs.OperatingSystemFamily.LINUX,
      },
    });

    // 3. Add Container (using your JSON config)
    const container = taskDefinition.addContainer('python-worker', {
      image: ecs.ContainerImage.fromAsset(path.join(__dirname, '../submodules/efsora-worker')),
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'ecs', logGroup: new cdk.aws_logs.LogGroup(this, 'WorkerLogGroup', { logGroupName: '/ecs/efsora-worker', removalPolicy: cdk.RemovalPolicy.DESTROY }) }),
      environment: {
        AWS_REGION: this.region,
        AWS_SQS_URL: props.queue.queueUrl,
        AWS_RDS_URL: props.database.dbInstanceEndpointAddress,
        AWS_RDS_SECRET: props.database.secret?.secretArn || '',
      },
      healthCheck: {
        command: ["CMD-SHELL", "curl -f http://localhost:8080 || exit 1"],
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        retries: 3,
        startPeriod: cdk.Duration.seconds(5),
      },
    });

    container.addPortMappings({
      containerPort: 8080,
      protocol: ecs.Protocol.TCP,
    });

    // 4. Permissions (Crucial!)
    const secretArn = props.database.secret?.secretArn;
    
    props.queue.grantConsumeMessages(taskDefinition.taskRole);
    if (secretArn) {
      taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'secretsmanager:GetSecretValue',
          'secretsmanager:DescribeSecret'
        ],
        resources: ['*'],
      }));
    }


    taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
      actions: ['bedrock:*'],
      resources: ['*'],
    }))

    taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
      actions: ['secretsmanager:GetSecretValue'],
      resources: [props.database.secret?.secretArn || '*'],
    }));

    

    // 5. Instantiate Service
    const workerService = new ecs.FargateService(this, 'WorkerService', {
      cluster,
      taskDefinition,
      desiredCount: 4,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      assignPublicIp: true
    });

    // props.database.connections.allowDefaultPortFrom(workerService.connections, 'Allow worker to connect to RDS');
    workerService.connections.allowToDefaultPort(props.database, 'Worker to RDS');

    new cdk.CfnOutput(this, 'ServiceName', {
      value: workerService.serviceName,
      description: 'ECS efsora-worker Service Name'
    })

    new cdk.CfnOutput(this, 'ServiceArn', {
      value: workerService.serviceArn,
      description: 'ECS efsora-worker ARN'
    })

    new cdk.CfnOutput(this, 'TaskDefinitionArn', {
      value: taskDefinition.taskDefinitionArn,
      description: 'Task Definition ARN',
    });

    new cdk.CfnOutput(this, 'db secret', {
      value: props.database.secret?.secretArn || '',
      description: 'DB secret'
    })


  }
}
