import * as cdk from 'aws-cdk-lib';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as sqs from 'aws-cdk-lib/aws-sqs';

interface DataStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
}

export class DataStack extends cdk.Stack {
  public readonly database: rds.DatabaseInstance;
  public readonly queue: sqs.Queue;

  constructor(scope: cdk.App, id: string, props: DataStackProps) {
    super(scope, id, props);

    // 1. SQS Queue
    this.queue = new sqs.Queue(this, 'EfsoraQueue', {
      visibilityTimeout: cdk.Duration.seconds(300),
    });

    // 2. RDS Postgres Instance
    this.database = new rds.DatabaseInstance(this, 'EfsoraDB', {
      instanceIdentifier: 'efsora-db',
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_17_6 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      multiAz: false,
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      // AUTOMATIC SECRET GENERATION
      credentials: rds.Credentials.fromGeneratedSecret('postgres'), 
      allocatedStorage: 20,
      removalPolicy: cdk.RemovalPolicy.DESTROY
    });



    // 1. Database Hostname
    new cdk.CfnOutput(this, 'RDSEndpoint', {
      value: this.database.dbInstanceEndpointAddress,
      description: 'The hostname of the RDS instance',
    });

    // 2. Database Port
    new cdk.CfnOutput(this, 'RDSPort', {
      value: this.database.dbInstanceEndpointPort,
      description: 'The port the database is listening on',
    });

    // 3. Secrets Manager ARN (Where the user/pass lives)
    if (this.database.secret) {
      new cdk.CfnOutput(this, 'RDSSecretARN', {
        value: this.database.secret.secretArn,
        description: 'ARN of the secret containing DB credentials',
      });
    }

    // 4. SQS Queue URL
    new cdk.CfnOutput(this, 'QueueURL', {
      value: this.queue.queueUrl,
      description: 'The URL of the SQS queue',
    });

  }
}
