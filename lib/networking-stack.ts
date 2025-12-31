import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';

export class NetworkingStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;

  constructor(scope: cdk.App, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.vpc = new ec2.Vpc(this, 'EfsoraVPC', {
      maxAzs: 2,
      natGateways: 0,
      // Creates Public subnets for your App and Private for your DB
      subnetConfiguration: [
        { name: 'Public', subnetType: ec2.SubnetType.PUBLIC},
        // { name: 'Private', subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });
  }
}
