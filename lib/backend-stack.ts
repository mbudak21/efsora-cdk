import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecs_patterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as path from 'path';
import * as rds from 'aws-cdk-lib/aws-rds';
import { Construct } from 'constructs';

interface BackendStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  database: rds.DatabaseInstance;
  queue: cdk.aws_sqs.IQueue;
  frontendUrl: string;
}

export class BackendStack extends cdk.Stack {
  public readonly loadBalancerDns: string;

  constructor(scope: Construct, id: string, props: BackendStackProps) {
    super(scope, id, props);

    // Create the Fargate Service with a Load Balancer
    const service = new ecs_patterns.ApplicationLoadBalancedFargateService(this, 'EfsoraBackendService', {
      vpc: props.vpc,
      assignPublicIp: true, // Can't pull from ECR without this
      cpu: 1024,      // 1 vCPU 
      memoryLimitMiB: 3072,
      desiredCount: 4,
      taskImageOptions: {
        // Build from local submodule
        image: ecs.ContainerImage.fromAsset(path.join(__dirname, '../submodules/efsora-backend')),
        containerName: 'springboot',
        containerPort: 8080,
        environment: {
          AWS_REGION: this.region,
          AWS_RDS_SECRET: props.database.secret?.secretArn || '',
          AWS_RDS_URL: props.database.dbInstanceEndpointAddress,
          AWS_RDS_DBNAME: 'postgres',
          AWS_RDS_PORT: '5432',
          AWS_SQS_URL: props.queue.queueUrl,
          AWS_FRONTEND_URL: props.frontendUrl,
        },
      },
      publicLoadBalancer: true // Exposed to the internet
    });

    // Configure Health Check
    service.targetGroup.configureHealthCheck({
      path: '/actuator/health',
      port: '8080',
      healthyThresholdCount: 5,
      unhealthyThresholdCount: 2,
      interval: cdk.Duration.seconds(30),
      timeout: cdk.Duration.seconds(5),
    });

    // Permissions: Allow the Backend to read the secret and talk to SQS
    props.database.secret?.grantRead(service.taskDefinition.taskRole);
    // props.database.connections.allowDefaultPortFrom(service.service);
    service.service.connections.allowTo(
      props.database,
      ec2.Port.tcp(5432),
      'Backend to RDS'
    );
    props.queue.grantSendMessages(service.taskDefinition.taskRole);

    this.loadBalancerDns = service.loadBalancer.loadBalancerDnsName;
  }
}
