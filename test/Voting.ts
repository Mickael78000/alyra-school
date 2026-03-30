import { expect } from "chai";
import "@nomicfoundation/hardhat-ethers-chai-matchers";
import hre from "hardhat";

const { ethers, networkHelpers } = await hre.network.connect() as any;


describe("Voting", function () {
  // Fixtures
  async function deployVotingFixture() {
    const [owner, voter1, voter2, voter3] = await ethers.getSigners();
    const Voting = await ethers.getContractFactory("Voting");
    const voting = await Voting.deploy();
    await voting.waitForDeployment();

    console.log("\n[Fixture] Voting deployed at:", await voting.getAddress());
    console.log("[Fixture] Owner:", owner.address);
    console.log("[Fixture] Voter1:", voter1.address);

    return { voting, owner, voter1, voter2, voter3 };
  }

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      const { voting, owner } = await networkHelpers.loadFixture(deployVotingFixture);
      expect(await voting.owner()).to.equal(owner.address);
    });

    it("Should initialize with RegisteringVoters status", async function () {
      const { voting } = await networkHelpers.loadFixture(deployVotingFixture);
      expect(await voting.workflowStatus()).to.equal(0n); // RegisteringVoters = 0
    });
  });

  describe("Voter Registration", function () {
    it("Should register voter by owner only during RegisteringVoters", async function () {
      const { voting, owner, voter1 } = await networkHelpers.loadFixture(deployVotingFixture);
      
      console.log("\n[Voter Registration] workflowStatus before:", await voting.workflowStatus());
      
      await expect(voting.connect(owner).addVoterToWhitelist(voter1.address))
        .to.emit(voting, "VoterRegistered")
        .withArgs(voter1.address);
      
      const voterInfo = await voting.getVoter(voter1.address);
      console.log("[Voter Registration] voter1 info after registration:", voterInfo);

      expect(voterInfo).to.deep.equal([
        true, false, 0n
      ]);
    });

    it("Should revert if not owner tries to register", async function () {
      const { voting, voter1, voter2 } = await networkHelpers.loadFixture(deployVotingFixture);
      await expect(
        voting.connect(voter2).addVoterToWhitelist(voter1.address)
      ).to.be.revertedWithCustomError(voting, "OwnableUnauthorizedAccount");
    });

    it("Should revert if already registered", async function () {
      const { voting, owner, voter1 } = await networkHelpers.loadFixture(deployVotingFixture);
      await voting.connect(owner).addVoterToWhitelist(voter1.address);
      await expect(voting.connect(owner).addVoterToWhitelist(voter1.address))
        .to.be.revertedWith("Already registered");
    });

    it("Should revert if wrong workflow status", async function () {
      const { voting, owner } = await networkHelpers.loadFixture(deployVotingFixture);
      await voting.connect(owner).startProposalsRegistration();
      await expect(voting.connect(owner).addVoterToWhitelist(owner.address))
        .to.be.revertedWith("Not registering voters");
    });
  });

  describe("Workflow Transitions", function () {
    it("Should transition RegisteringVoters -> ProposalsRegistrationStarted", async function () {
      const { voting, owner } = await networkHelpers.loadFixture(deployVotingFixture);
      
      console.log("\n[Workflow] status before startProposalsRegistration:", await voting.workflowStatus());

      await expect(voting.connect(owner).startProposalsRegistration())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(0, 1); // RegisteringVoters -> ProposalsRegistrationStarted
      
      const statusAfter = await voting.workflowStatus();
      console.log("[Workflow] status after startProposalsRegistration:", statusAfter);
      
      expect(statusAfter).to.equal(1n);
    });

    it("Should revert wrong status transitions", async function () {
      const { voting, owner } = await networkHelpers.loadFixture(deployVotingFixture);
      await expect(voting.connect(owner).endProposalRegistration())
        .to.be.revertedWith("Wrong status");
    });
  });

  describe("Proposal Registration", function () {
    let voting: any, owner: any, voter1: any, voter2: any;

    beforeEach(async function () {
      const fixture = await networkHelpers.loadFixture(deployVotingFixture);
      voting = fixture.voting;
      owner = fixture.owner;
      voter1 = fixture.voter1;
      voter2 = fixture.voter2;
      await voting.connect(owner).addVoterToWhitelist(voter1.address);
      await voting.connect(owner).startProposalsRegistration();
    });

    it("Should allow registered voter to add proposal", async function () {
      console.log("\n[Proposal Registration] status before vote:", await voting.workflowStatus());
      console.log("[Proposal Registration] voter1 before:", await voting.getVoter(voter1.address));
      const desc = "Proposal 1";
      await expect(voting.connect(voter1).addProposal(desc))
        .to.emit(voting, "ProposalRegistered")
        .withArgs(0);
      
      
      const proposalAfter = await voting.proposals(0);
      const voterAfter = await voting.getVoter(voter1.address);

      console.log("[Proposal Registration] proposal[0] after:", proposalAfter);
      console.log("[Proposal Registration] voter1 after:", voterAfter);
      
      expect(await voting.proposals(0)).to.deep.equal([desc, 0n]);
    });

    it("Should revert unregistered voter", async function () {
      await expect(voting.connect(voter2).addProposal("test"))
        .to.be.revertedWith("Not registered");
    });

    it("Should revert wrong status", async function () {
      await voting.connect(owner).endProposalRegistration();
      await expect(voting.connect(voter1).addProposal("test"))
        .to.be.revertedWith("Not registering proposals");
    });
  });

  describe("Voting Session", function () {
    let voting: any, owner: any, voter1: any, voter2: any;

    beforeEach(async function () {
      const fixture = await networkHelpers.loadFixture(deployVotingFixture);
      voting = fixture.voting;
      owner = fixture.owner;
      voter1 = fixture.voter1;
      voter2 = fixture.voter2;
      
      // Setup: register voters, add proposal
      await voting.connect(owner).addVoterToWhitelist(voter1.address);
      await voting.connect(owner).addVoterToWhitelist(voter2.address);
      await voting.connect(owner).startProposalsRegistration();
      await voting.connect(voter1).addProposal("Proposal 1");
      await voting.connect(owner).endProposalRegistration();
      await voting.connect(owner).startVotingSession();
    });

    it("Should allow registered voter to vote once per proposal", async function () {
      await expect(voting.connect(voter1).vote(0n))
        .to.emit(voting, "Voted")
        .withArgs(voter1.address, 0);
      expect(await voting.proposals(0)).to.deep.equal(["Proposal 1", 1n]);
      expect(await voting.getVoter(voter1.address)).to.deep.equal([
        true, true, 0n
      ]);
    });

    it("Should revert double vote", async function () {
      await voting.connect(voter1).vote(0n);
      await expect(voting.connect(voter1).vote(0n))
        .to.be.revertedWith("Already voted");
    });

    it("Should revert invalid proposal", async function () {
      await expect(voting.connect(voter1).vote(99n))
        .to.be.revertedWith("Invalid proposal");
    });

    it("Should revert wrong status", async function () {
      await voting.connect(owner).endVotingSession();
      console.log("\n[Voting Session] status before invalid vote:", await voting.workflowStatus());
      await expect(voting.connect(voter1).vote(0n))
        .to.be.revertedWith("Not voting session");
    });
  });

  describe("Vote Tallying", function () {
    let voting: any, owner: any, voter1: any, voter2: any, voter3: any;

    beforeEach(async function () {
      const fixture = await networkHelpers.loadFixture(deployVotingFixture);
      voting = fixture.voting;
      owner = fixture.owner;
      voter1 = fixture.voter1;
      voter2 = fixture.voter2;
      voter3 = fixture.voter3;
      
      // Setup up to VotingSessionStarted (status 3)
      await voting.connect(owner).addVoterToWhitelist(voter1.address);
      await voting.connect(owner).addVoterToWhitelist(voter2.address);
      await voting.connect(owner).addVoterToWhitelist(voter3.address); 
      await voting.connect(owner).startProposalsRegistration();
      
      // Add 2 proposals for highest-vote test
      await voting.connect(voter1).addProposal("Proposal 0");
      await voting.connect(voter1).addProposal("Proposal 1");
      
      await voting.connect(owner).endProposalRegistration();
      await voting.connect(owner).startVotingSession();
    });

    it("Should tally votes correctly - single winner", async function () {
      // Vote for proposal 0 during VotingSessionStarted
      console.log("\n[Tally] status initial:", await voting.workflowStatus());
      await voting.connect(voter1).vote(0n);
      console.log("[Tally] proposal[0] after vote:", await voting.proposals(0));
      
      // Complete workflow
      await voting.connect(owner).endVotingSession();
      console.log("[Tally] status after endVotingSession:", await voting.workflowStatus());
      await voting.connect(owner).tallyVotes();
      const statusAfterTally = await voting.workflowStatus();
      const winner = await voting.winningProposalId();

      console.log("[Tally] status after tallyVotes:", statusAfterTally);
      console.log("[Tally] winningProposalId:", winner);
      
      // Assert final state
      expect(statusAfterTally).to.equal(5n);
      expect(winner).to.equal(0n);
    });

    it("Should select highest vote proposal", async function () {
      // TOUS les votes PENDANT VotingSessionStarted
      await voting.connect(voter1).vote(0n);      // Prop 0: 1 vote
      await voting.connect(voter2).vote(1n);      // Prop 1: 1 vote
      await voting.connect(voter3).vote(1n);      // Prop 1: 2 votes ← Gagnant !
      
      // Debug revote impossible
      console.log("🚫 Test revote bloqué pour voter1");
      await expect(voting.connect(voter1).vote(1n))
        .to.be.revertedWith("Already voted");
      
      // Fermer et compter
      await voting.connect(owner).endVotingSession();
      await voting.connect(owner).tallyVotes();
      
      const winner = await voting.winningProposalId();
      console.log("[Tally] Final scores → Prop0:1, Prop1:2 → Winner:", winner);
      expect(winner).to.equal(1n);  // Index proposal 1 (2 votes)
    });

    it("Should revert if not ended voting", async function () {
      // Don't call endVotingSession() - stay at VotingSessionStarted (status 3)
      await expect(voting.connect(owner).tallyVotes())
        .to.be.revertedWith("Wrong status"); // Contract require(workflowStatus == VotingSessionEnded)
    });
  });


  describe("View Functions", function () {
    it("Should return voter info for registered users", async function () {
      const { voting, owner, voter1 } = await networkHelpers.loadFixture(deployVotingFixture);
       // 1. Inscrire owner (pour getVoter)
        //await voting.connect(owner).addVoterToWhitelist(owner.address);
        await voting.connect(owner).addVoterToWhitelist(voter1.address);
        
        // 2. Créer proposal 0
        await voting.connect(owner).startProposalsRegistration();
        await voting.connect(voter1).addProposal("Proposal 0");
        await voting.connect(owner).endProposalRegistration();
        await voting.connect(owner).startVotingSession();
        
        // 3. Voter
        await voting.connect(voter1).vote(0n);
      
      const voterInfo = await voting.getVoter(voter1.address);
      expect(voterInfo).to.deep.equal([true, true, 0n]);
    });

    it("Should revert getVoter for non-voters", async function () {
      const { voting, voter1 } = await networkHelpers.loadFixture(deployVotingFixture);
      await expect(voting.getVoter(voter1.address))
        .to.be.revertedWith("Not voter");
    });
  });

  describe("Events", function () {
    it("Should emit all expected events", async function () {
      const { voting, owner, voter1 } = await networkHelpers.loadFixture(deployVotingFixture);
      
      // VoterRegistered
      await expect(voting.connect(owner).addVoterToWhitelist(voter1.address))
        .to.emit(voting, "VoterRegistered")
        .withArgs(voter1.address);
      
      // WorkflowStatusChange
      await expect(voting.connect(owner).startProposalsRegistration())
        .to.emit(voting, "WorkflowStatusChange")
        .withArgs(0, 1);
      
      // ProposalRegistered
      const proposalCountBefore = await voting.proposals.length;  // Ex: 1

      await expect(voting.connect(voter1).addProposal("Test"))
        .to.emit(voting, "ProposalRegistered")
        .withArgs(proposalCountBefore);  // 1 → OK pour n'importe quelle position !
      
      // Voted
      await voting.connect(owner).endProposalRegistration();
      await voting.connect(owner).startVotingSession();
      
      await expect(voting.connect(voter1).vote(0n))
        .to.emit(voting, "Voted")
        .withArgs(voter1.address, 0);
    });
  });
});
